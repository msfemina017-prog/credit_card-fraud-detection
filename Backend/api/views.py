
import logging
import json
import math
from datetime import timedelta

import joblib
import pandas as pd

from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import DatabaseError, IntegrityError, transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.forms import EmailField
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST, require_http_methods
from functools import wraps
from .models import Transaction

logger = logging.getLogger(__name__)

MODEL_PATH = settings.BASE_DIR / "best_fraud_detection_model.pkl"
SCALER_PATH = settings.BASE_DIR / "fraud_detection_scaler.pkl"
model = joblib.load(MODEL_PATH)
scaler = joblib.load(SCALER_PATH)
FEATURE_COLUMNS = ["Time", *[f"V{i}" for i in range(1, 29)], "Amount"]


def api_login_required(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"error": "Authentication required"}, status=401)
        if not request.user.is_active:
            return JsonResponse({"error": "This account is inactive"}, status=403)
        return view(request, *args, **kwargs)

    return wrapped


def admin_required(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"error": "Authentication required"}, status=401)
        if not request.user.is_active or not request.user.is_staff:
            return JsonResponse({"error": "Administrator access required"}, status=403)
        return view(request, *args, **kwargs)

    return wrapped


def read_json_body(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None, JsonResponse({"error": "Request body must be valid JSON"}, status=400)

    if not isinstance(data, dict):
        return None, JsonResponse({"error": "Request body must be a JSON object"}, status=400)
    return data, None


def user_payload(user):
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "is_staff": user.is_staff,
    }


@require_GET
def home(request):
    return JsonResponse({
        "message": "Credit Card Fraud Detection API is Working!",
        "model_status": "ML Model Loaded Successfully!"
    })


@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"detail": "CSRF cookie set"})


@require_POST
def predict(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)
    if not request.user.is_active:
        return JsonResponse({"error": "This account is inactive"}, status=403)

    data, error = read_json_body(request)
    if error:
        return error

    features = data.get("features")
    if not isinstance(features, list) or len(features) != len(FEATURE_COLUMNS):
        return JsonResponse({"error": "Exactly 30 numeric features are required"}, status=400)

    if any(isinstance(value, bool) or not isinstance(value, (int, float)) for value in features):
        return JsonResponse({"error": "All 30 features must be numeric"}, status=400)

    try:
        numeric_features = [float(value) for value in features]
    except (TypeError, ValueError, OverflowError):
        return JsonResponse({"error": "All 30 features must be numeric"}, status=400)

    if any(not math.isfinite(value) for value in numeric_features):
        return JsonResponse({"error": "Feature values must be finite numbers"}, status=400)

    amount = numeric_features[-1]
    elapsed_time = numeric_features[0]
    if amount < 0 or elapsed_time < 0:
        return JsonResponse({"error": "Amount and time must be non-negative"}, status=400)

    feature_frame = pd.DataFrame([numeric_features], columns=FEATURE_COLUMNS)
    try:
        feature_frame[["Time", "Amount"]] = scaler.transform(
            feature_frame[["Time", "Amount"]]
        )
        prediction = int(model.predict(feature_frame)[0])
    except Exception:
        logger.exception("Fraud model prediction failed")
        return JsonResponse({"error": "Prediction service is temporarily unavailable"}, status=500)

    if prediction not in (0, 1):
        logger.error("Fraud model returned unsupported prediction: %s", prediction)
        return JsonResponse({"error": "Prediction service returned an invalid result"}, status=500)

    try:
        record = Transaction.objects.create(
            user=request.user,
            amount=amount,
            time=elapsed_time,
            prediction=prediction,
            features=numeric_features,
        )
    except DatabaseError:
        logger.exception("Unable to save fraud prediction")
        return JsonResponse({"error": "Prediction could not be saved"}, status=500)

    return JsonResponse({
        "id": record.id,
        "prediction": prediction,
        "result": "Fraud" if prediction == 1 else "Not Fraud",
        "created_at": record.created_at.isoformat(),
    })


@require_POST
def transaction_details(request):
    data, error = read_json_body(request)
    if error:
        return error

    try:
        amount = float(data["amount"])
        elapsed_time = float(data["time"])
    except (KeyError, TypeError, ValueError, OverflowError):
        return JsonResponse({"error": "Please provide valid amount and time"}, status=400)

    if not math.isfinite(amount) or not math.isfinite(elapsed_time):
        return JsonResponse({"error": "Amount and time must be finite numbers"}, status=400)
    if amount < 0 or elapsed_time < 0:
        return JsonResponse({"error": "Amount and time must be non-negative"}, status=400)

    return JsonResponse({
        "status": "Success",
        "message": "Transaction details received successfully",
        "amount": amount,
        "time": elapsed_time,
    })


@require_POST
def register(request):
    data, error = read_json_body(request)
    if error:
        return error

    username = data.get("username")
    email = data.get("email", "")
    password = data.get("password")
    if not isinstance(username, str) or not username.strip():
        return JsonResponse({"error": "A username is required"}, status=400)
    username = username.strip()
    if len(username) > 150:
        return JsonResponse({"error": "Username must be 150 characters or fewer"}, status=400)
    if not isinstance(email, str) or not isinstance(password, str):
        return JsonResponse({"error": "A valid email and password are required"}, status=400)
    try:
        email = EmailField().clean(email)
    except ValidationError as exc:
        return JsonResponse({"error": exc.messages[0]}, status=400)
    if User.objects.filter(username__iexact=username).exists():
        return JsonResponse({"error": "That username is already in use"}, status=409)

    candidate = User(username=username, email=email)
    try:
        candidate.full_clean(exclude=("password",))
    except ValidationError as exc:
        return JsonResponse({"error": " ".join(exc.messages)}, status=400)
    try:
        validate_password(password, user=candidate)
    except ValidationError as exc:
        return JsonResponse({"error": " ".join(exc.messages)}, status=400)

    try:
        with transaction.atomic():
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
            )
    except IntegrityError:
        return JsonResponse({"error": "That username is already in use"}, status=409)

    login(request, user)
    return JsonResponse({"user": user_payload(user)}, status=201)


@require_POST
def sign_in(request):
    data, error = read_json_body(request)
    if error:
        return error

    username = data.get("username")
    password = data.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return JsonResponse({"error": "Username and password are required"}, status=400)

    user = authenticate(request, username=username.strip(), password=password)
    if user is None:
        return JsonResponse({"error": "Incorrect username or password"}, status=400)

    login(request, user)
    return JsonResponse({"user": user_payload(user)})


@require_POST
def admin_sign_in(request):
    data, error = read_json_body(request)
    if error:
        return error

    username = data.get("username")
    password = data.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return JsonResponse({"error": "Username and password are required"}, status=400)

    user = authenticate(request, username=username.strip(), password=password)
    if user is None or not user.is_staff:
        return JsonResponse({"error": "Incorrect administrator credentials"}, status=400)

    login(request, user)
    return JsonResponse({"user": user_payload(user)})


@require_POST
@api_login_required
def sign_out(request):
    logout(request)
    return JsonResponse({"detail": "Signed out"})


@require_GET
@api_login_required
def current_user(request):
    return JsonResponse({"user": user_payload(request.user)})


@require_POST
@api_login_required
def update_profile(request):
    data, error = read_json_body(request)
    if error:
        return error

    for field in ("email", "first_name", "last_name"):
        value = data.get(field, getattr(request.user, field))
        if not isinstance(value, str):
            return JsonResponse({"error": f"{field.replace('_', ' ').title()} must be text"}, status=400)
        setattr(request.user, field, value.strip())

    try:
        request.user.full_clean(exclude=("password", "username"))
    except ValidationError as exc:
        return JsonResponse({"error": " ".join(exc.messages)}, status=400)

    request.user.save(update_fields=("email", "first_name", "last_name"))
    return JsonResponse({"user": user_payload(request.user)})


@require_GET
@api_login_required
def transaction_history(request):
    records = Transaction.objects.filter(user=request.user).values(
        "id", "amount", "time", "prediction", "created_at"
    )[:100]
    return JsonResponse({
        "transactions": [
            {
                **record,
                "result": "Fraud" if record["prediction"] == 1 else "Not Fraud",
                "created_at": record["created_at"].isoformat(),
            }
            for record in records
        ]
    })


@require_GET
@api_login_required
def dashboard_stats(request):
    transactions = Transaction.objects.filter(user=request.user)
    summary = transactions.aggregate(
        total=Count("id"),
        fraud=Count("id", filter=Q(prediction=1)),
        amount=Sum("amount"),
    )
    today = timezone.localdate()
    first_day = today - timedelta(days=6)
    daily_totals = {
        item["day"]: item["count"]
        for item in transactions.filter(created_at__date__gte=first_day)
        .values(day=TruncDate("created_at"))
        .annotate(count=Count("id"))
    }
    daily = [
        {
            "date": (first_day + timedelta(days=offset)).isoformat(),
            "count": daily_totals.get(first_day + timedelta(days=offset), 0),
        }
        for offset in range(7)
    ]
    total = summary["total"] or 0
    fraud = summary["fraud"] or 0
    return JsonResponse({
        "total_transactions": total,
        "fraud_transactions": fraud,
        "legitimate_transactions": total - fraud,
        "total_amount": summary["amount"] or 0,
        "fraud_rate": round((fraud / total) * 100, 1) if total else 0,
        "daily": daily,
    })


@require_GET
@admin_required
def admin_overview(request):
    transactions = Transaction.objects.all()
    summary = transactions.aggregate(
        total=Count("id"),
        fraud=Count("id", filter=Q(prediction=1)),
    )
    total = summary["total"] or 0
    fraud = summary["fraud"] or 0
    return JsonResponse({
        "total_users": User.objects.count(),
        "active_users": User.objects.filter(is_active=True).count(),
        "total_transactions": total,
        "fraud_transactions": fraud,
        "safe_transactions": total - fraud,
        "fraud_rate": round((fraud / total) * 100, 1) if total else 0,
    })


@require_GET
@admin_required
def admin_users(request):
    users = User.objects.annotate(transaction_count=Count("transactions")).order_by("-date_joined")
    search = request.GET.get("search", "").strip()
    if search:
        users = users.filter(
            Q(username__icontains=search)
            | Q(email__icontains=search)
            | Q(first_name__icontains=search)
            | Q(last_name__icontains=search)
        )
    return JsonResponse({
        "users": [
            {
                **user_payload(user),
                "is_active": user.is_active,
                "joined_at": user.date_joined.isoformat(),
                "transaction_count": user.transaction_count,
            }
            for user in users[:200]
        ]
    })


@require_http_methods(["PATCH", "DELETE"])
@admin_required
def admin_user_detail(request, user_id):
    try:
        user = User.objects.get(pk=user_id)
    except User.DoesNotExist:
        return JsonResponse({"error": "User not found"}, status=404)

    if request.method == "DELETE":
        if user.pk == request.user.pk:
            return JsonResponse({"error": "You cannot delete your own account"}, status=400)
        if user.is_superuser:
            return JsonResponse({"error": "Superuser accounts cannot be deleted here"}, status=400)
        user.delete()
        return JsonResponse({"detail": "User deleted"})

    data, error = read_json_body(request)
    if error:
        return error

    for field in ("email", "first_name", "last_name"):
        value = data.get(field, getattr(user, field))
        if not isinstance(value, str):
            return JsonResponse({"error": f"{field.replace('_', ' ').title()} must be text"}, status=400)
        setattr(user, field, value.strip())

    is_active = data.get("is_active", user.is_active)
    if not isinstance(is_active, bool):
        return JsonResponse({"error": "Active status must be a boolean"}, status=400)
    if user.pk == request.user.pk and not is_active:
        return JsonResponse({"error": "You cannot deactivate your own account"}, status=400)
    if user.is_superuser and not is_active:
        return JsonResponse({"error": "Superuser accounts cannot be deactivated here"}, status=400)
    user.is_active = is_active

    try:
        user.full_clean(exclude=("password", "username"))
    except ValidationError as exc:
        return JsonResponse({"error": " ".join(exc.messages)}, status=400)

    user.save(update_fields=("email", "first_name", "last_name", "is_active"))
    return JsonResponse({"user": user_payload(user), "is_active": user.is_active})


@require_GET
@admin_required
def admin_transactions(request):
    records = Transaction.objects.select_related("user").all()
    search = request.GET.get("search", "").strip()
    result = request.GET.get("result", "").strip().lower()
    if search:
        conditions = Q(user__username__icontains=search) | Q(user__email__icontains=search)
        if search.isdigit():
            conditions |= Q(pk=int(search))
        records = records.filter(conditions)
    if result in ("fraud", "safe"):
        records = records.filter(prediction=1 if result == "fraud" else 0)
    return JsonResponse({
        "transactions": [
            {
                "id": record.id,
                "username": record.user.username,
                "amount": record.amount,
                "time": record.time,
                "prediction": record.prediction,
                "result": "Fraud" if record.prediction == 1 else "Safe",
                "created_at": record.created_at.isoformat(),
            }
            for record in records[:500]
        ]
    })


@require_GET
@admin_required
def admin_reports(request):
    today = timezone.localdate()
    first_day = today - timedelta(days=29)
    records = Transaction.objects.filter(created_at__date__gte=first_day)
    totals = {
        item["day"]: item
        for item in records.values(day=TruncDate("created_at"))
        .annotate(
            total=Count("id"),
            fraud=Count("id", filter=Q(prediction=1)),
        )
    }
    daily = []
    for offset in range(30):
        day = first_day + timedelta(days=offset)
        item = totals.get(day, {})
        daily.append({
            "date": day.isoformat(),
            "total": item.get("total", 0),
            "fraud": item.get("fraud", 0),
        })

    summary = Transaction.objects.aggregate(
        total=Count("id"),
        fraud=Count("id", filter=Q(prediction=1)),
    )
    total = summary["total"] or 0
    fraud = summary["fraud"] or 0
    return JsonResponse({
        "total_transactions": total,
        "fraud_transactions": fraud,
        "safe_transactions": total - fraud,
        "fraud_rate": round((fraud / total) * 100, 1) if total else 0,
        "daily": daily,
    })
