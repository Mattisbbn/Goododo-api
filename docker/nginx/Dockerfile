FROM nginxinc/nginx-unprivileged:stable-alpine

COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY apps/api/public/ /var/www/html/public/
