from django.urls import path
from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('auth/csrf/', views.csrf_token, name='csrf-token'),
    path('auth/register/', views.register, name='register'),
    path('auth/login/', views.sign_in, name='login'),
    path('auth/admin-login/', views.admin_sign_in, name='admin-login'),
    path('auth/logout/', views.sign_out, name='logout'),
    path('auth/me/', views.current_user, name='current-user'),
    path('auth/profile/', views.update_profile, name='update-profile'),
    path('predict/', views.predict, name='predict'),
    path('transaction/', views.transaction_details, name='transaction'),
    path('transactions/', views.transaction_history, name='transaction-history'),
    path('stats/', views.dashboard_stats, name='dashboard-stats'),
    path('admin/overview/', views.admin_overview, name='admin-overview'),
    path('admin/users/', views.admin_users, name='admin-users'),
    path('admin/users/<int:user_id>/', views.admin_user_detail, name='admin-user-detail'),
    path('admin/transactions/', views.admin_transactions, name='admin-transactions'),
    path('admin/reports/', views.admin_reports, name='admin-reports'),
]