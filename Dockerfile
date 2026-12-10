# syntax=docker/dockerfile:1
FROM php:8.5-fpm-alpine3.23 AS base

RUN apk add --no-cache libpq \
    && apk add --no-cache --virtual .build-deps $PHPIZE_DEPS libpq-dev \
    && docker-php-ext-install -j"$(nproc)" pdo_pgsql \
    && apk del .build-deps

WORKDIR /var/www/html

RUN mkdir -p bootstrap/cache storage/app/private storage/app/public \
        storage/framework/cache/data storage/framework/sessions \
        storage/framework/testing storage/framework/views storage/logs \
    && chown -R www-data:www-data bootstrap/cache storage

FROM base AS dev

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
ENV COMPOSER_HOME=/tmp/composer \
    COMPOSER_CACHE_DIR=/var/cache/composer
RUN apk add --no-cache unzip \
    && install -d -o www-data -g www-data /var/cache/composer \
    && cp "$PHP_INI_DIR/php.ini-development" "$PHP_INI_DIR/php.ini"

USER www-data
STOPSIGNAL SIGTERM
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]

FROM base AS prod

RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php/opcache.ini /usr/local/etc/php/conf.d/zz-opcache.ini

COPY apps/api/composer.json apps/api/composer.lock ./
RUN --mount=type=bind,from=composer:2,source=/usr/bin/composer,target=/usr/local/bin/composer \
    --mount=type=cache,target=/tmp/composer/cache \
    apk add --no-cache --virtual .composer-deps unzip \
    && COMPOSER_HOME=/tmp/composer COMPOSER_ALLOW_SUPERUSER=1 \
        composer install --no-dev --no-interaction --no-progress --prefer-dist --no-scripts --no-autoloader \
    && apk del .composer-deps

COPY apps/api/ ./
RUN --mount=type=bind,from=composer:2,source=/usr/bin/composer,target=/usr/local/bin/composer \
    export COMPOSER_HOME=/tmp/composer COMPOSER_ALLOW_SUPERUSER=1 \
    && composer dump-autoload --no-dev --optimize --no-interaction \
    && composer check-platform-reqs --no-dev \
    && chown -R www-data:www-data bootstrap/cache storage

USER www-data
COPY --chmod=755 docker/php/start-production.sh /usr/local/bin/start-production
ENTRYPOINT ["start-production"]
CMD ["php-fpm"]
