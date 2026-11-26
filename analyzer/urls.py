from django.urls import path
from . import views

urlpatterns = [
    path('', views.home_view, name='home'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),
    
    path('dashboard/', views.dashboard_view, name='dashboard'),
    path('explainer/', views.explainer_view, name='explainer'),
    path('history/', views.history_view, name='history'),
    path('profile/', views.profile_view, name='profile'),
    
    # API endpoints
    path('api/analyze/', views.api_analyze, name='api_analyze'),
    path('api/run/', views.api_run_code, name='api_run_code'),
    path('api/history/<int:analysis_id>/delete/', views.api_delete_history, name='api_delete_history'),
]
