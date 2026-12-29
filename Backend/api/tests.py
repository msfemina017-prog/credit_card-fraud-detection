from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import Client, TestCase

from .models import Transaction
from .views import FEATURE_COLUMNS


class AuthenticationApiTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.client.get("/api/auth/csrf/")
        self.csrf_token = self.client.cookies["csrftoken"].value

    def post_json(self, path, data):
        return self.client.post(
            path,
            data=data,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.csrf_token,
            HTTP_ORIGIN="http://localhost:5173",
        )

    def test_registration_creates_hashed_password_and_session(self):
        response = self.post_json("/api/auth/register/", {
            "username": "demo-user",
            "email": "demo@example.com",
            "password": "secure-example-password-48!",
        })

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username="demo-user")
        self.assertNotEqual(user.password, "secure-example-password-48!")
        self.assertTrue(user.check_password("secure-example-password-48!"))
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)

    def test_login_rejects_bad_credentials_and_accepts_good_credentials(self):
        user = User.objects.create_user(username="demo-user", password="secure-example-password-48!")
        rejected = self.post_json("/api/auth/login/", {
            "username": user.username,
            "password": "wrong-password",
        })
        accepted = self.post_json("/api/auth/login/", {
            "username": user.username,
            "password": "secure-example-password-48!",
        })

        self.assertEqual(rejected.status_code, 400)
        self.assertEqual(accepted.status_code, 200)

    def test_authentication_mutations_require_csrf(self):
        client = Client(enforce_csrf_checks=True)
        response = client.post(
            "/api/auth/register/",
            data='{"username":"no-csrf","email":"a@example.com","password":"secure-example-password-48!"}',
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(username="no-csrf").exists())

    def test_private_api_rejects_anonymous_requests(self):
        self.assertEqual(self.client.get("/api/transactions/").status_code, 401)
        self.assertEqual(self.client.get("/api/stats/").status_code, 401)
        prediction = self.client.post(
            "/api/predict/",
            data={"features": [0] * 30},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.csrf_token,
            HTTP_ORIGIN="http://localhost:5173",
        )
        self.assertEqual(prediction.status_code, 401)


class FraudPredictionApiTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="analyst", password="secure-example-password-48!")
        self.client.force_login(self.user)

    @patch("api.views.model.predict", return_value=[1])
    @patch("api.views.scaler.transform", side_effect=lambda values: values)
    def test_prediction_keeps_model_feature_order_and_saves_user_history(self, transform, predict):
        feature_values = list(range(30))
        response = self.client.post(
            "/api/predict/",
            data={"features": feature_values},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["result"], "Fraud")
        transform.assert_called_once()
        predict.assert_called_once()
        frame = predict.call_args.args[0]
        self.assertEqual(list(frame.columns), FEATURE_COLUMNS)
        self.assertEqual(list(frame.iloc[0]), [float(value) for value in feature_values])
        record = Transaction.objects.get()
        self.assertEqual(record.user, self.user)
        self.assertEqual(record.features, [float(value) for value in feature_values])

    def test_prediction_rejects_wrong_length_and_non_finite_features(self):
        too_short = self.client.post(
            "/api/predict/",
            data={"features": [0] * 29},
            content_type="application/json",
        )
        not_finite = self.client.post(
            "/api/predict/",
            data={"features": [0] * 29 + [float("inf")]},
            content_type="application/json",
        )

        self.assertEqual(too_short.status_code, 400)
        self.assertEqual(not_finite.status_code, 400)
        self.assertEqual(Transaction.objects.count(), 0)

    def test_history_and_dashboard_are_limited_to_signed_in_user(self):
        Transaction.objects.create(
            user=self.user,
            amount=45.5,
            time=100,
            prediction=0,
            features=[0] * 30,
        )
        other_user = User.objects.create_user(username="other", password="secure-example-password-48!")
        Transaction.objects.create(
            user=other_user,
            amount=100,
            time=200,
            prediction=1,
            features=[1] * 30,
        )

        history = self.client.get("/api/transactions/").json()["transactions"]
        stats = self.client.get("/api/stats/").json()

        self.assertEqual(len(history), 1)
        self.assertEqual(stats["total_transactions"], 1)
        self.assertEqual(stats["fraud_transactions"], 0)
        self.assertEqual(stats["total_amount"], 45.5)

    def test_profile_update_and_logout(self):
        profile = self.client.post(
            "/api/auth/profile/",
            data={
                "email": "analyst@example.com",
                "first_name": "Avery",
                "last_name": "Analyst",
            },
            content_type="application/json",
        )

        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["user"]["email"], "analyst@example.com")
        self.assertEqual(profile.json()["user"]["first_name"], "Avery")

        logout = self.client.post("/api/auth/logout/", data={}, content_type="application/json")
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)


class AdminApiTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="admin",
            password="secure-example-password-48!",
            is_staff=True,
        )
        self.user = User.objects.create_user(
            username="customer",
            email="customer@example.com",
            password="secure-example-password-48!",
        )
        self.client = Client()

    def test_admin_login_requires_staff_account(self):
        regular_client = Client()
        regular = regular_client.post(
            "/api/auth/admin-login/",
            data={"username": self.user.username, "password": "secure-example-password-48!"},
            content_type="application/json",
        )
        admin = self.client.post(
            "/api/auth/admin-login/",
            data={"username": self.admin.username, "password": "secure-example-password-48!"},
            content_type="application/json",
        )

        self.assertEqual(regular.status_code, 400)
        self.assertEqual(admin.status_code, 200)
        self.assertTrue(admin.json()["user"]["is_staff"])

    def test_admin_endpoints_reject_non_staff_and_anonymous_users(self):
        self.assertEqual(self.client.get("/api/admin/overview/").status_code, 401)
        self.client.force_login(self.user)
        self.assertEqual(self.client.get("/api/admin/overview/").status_code, 403)

    def test_inactive_accounts_cannot_use_private_endpoints(self):
        self.user.is_active = False
        self.user.save(update_fields=("is_active",))
        self.client.force_login(self.user)

        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)
        self.assertEqual(self.client.get("/api/transactions/").status_code, 401)

    def test_admin_overview_users_transactions_and_filters(self):
        Transaction.objects.create(
            user=self.user, amount=42.5, time=10, prediction=1, features=[0] * 30,
        )
        Transaction.objects.create(
            user=self.admin, amount=12, time=20, prediction=0, features=[0] * 30,
        )
        self.client.force_login(self.admin)

        overview = self.client.get("/api/admin/overview/").json()
        users = self.client.get("/api/admin/users/?search=customer").json()["users"]
        fraud = self.client.get("/api/admin/transactions/?result=fraud").json()["transactions"]
        reports = self.client.get("/api/admin/reports/").json()

        self.assertEqual(overview["total_users"], 2)
        self.assertEqual(overview["total_transactions"], 2)
        self.assertEqual(overview["fraud_transactions"], 1)
        self.assertEqual([item["username"] for item in users], ["customer"])
        self.assertEqual(len(fraud), 1)
        self.assertEqual(fraud[0]["username"], "customer")
        self.assertEqual(reports["safe_transactions"], 1)
        self.assertEqual(len(reports["daily"]), 30)

    def test_admin_can_update_and_delete_users_but_not_self(self):
        self.client.force_login(self.admin)
        self_deactivation = self.client.patch(
            f"/api/admin/users/{self.admin.id}/",
            data={"is_active": False},
            content_type="application/json",
        )
        self.assertEqual(self_deactivation.status_code, 400)

        updated = self.client.patch(
            f"/api/admin/users/{self.user.id}/",
            data={"first_name": "Avery", "is_active": False},
            content_type="application/json",
        )
        self.assertEqual(updated.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, "Avery")
        self.assertFalse(self.user.is_active)

        blocked = self.client.delete(f"/api/admin/users/{self.admin.id}/")
        deleted = self.client.delete(f"/api/admin/users/{self.user.id}/")
        self.assertEqual(blocked.status_code, 400)
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(User.objects.filter(pk=self.user.id).exists())
