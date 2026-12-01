#!/usr/bin/env python
"""Django's manage.py for VoltTn backend."""
import os
import sys

# Critical: Set PYTHONPATH to include the backend directory
# This ensures rest_framework_simplejwt and other modules are found
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

# Also add parent directories
parent_dir = os.path.dirname(backend_dir)
if parent_dir not in sys.path:
    sys.path.insert(0, parent_dir)

# Set the Django settings module
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

def main():
    """Run Django management commands."""
    from django.core.management import execute_from_command_line
    execute_from_command_line([sys.argv[0]] + sys.argv[1:])

if __name__ == '__main__':
    main()