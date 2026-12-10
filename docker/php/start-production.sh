#!/bin/sh
set -eu

if [ "$1" = php-fpm ]; then
    php artisan config:cache
    php artisan migrate --force
fi

exec docker-php-entrypoint "$@"
