<?php
// Bỏ những thứ WordPress tự chèn vào <head>/<body> mà web cũ không có (để giao diện y như cũ).
if (!defined('ABSPATH')) exit;

add_filter('show_admin_bar', '__return_false'); // thanh quản trị đè lên menu — vào /wp-admin để quản trị

add_action('init', function () {
  foreach (['wp_generator', 'rsd_link', 'wlwmanifest_link', 'wp_shortlink_wp_head', 'rest_output_link_wp_head',
            'wp_oembed_add_discovery_links', 'rel_canonical', 'feed_links_extra'] as $fn) remove_action('wp_head', $fn);
  remove_action('wp_head', 'feed_links', 2);
  remove_action('wp_head', 'print_emoji_detection_script', 7);
  remove_action('wp_print_styles', 'print_emoji_styles');
  remove_action('wp_head', 'wp_print_auto_sizes_contain_css_fix', 1);
});

add_action('wp_enqueue_scripts', function () {
  foreach (['wp-block-library', 'wp-block-library-theme', 'global-styles', 'classic-theme-styles'] as $h) wp_dequeue_style($h);
}, 100);
remove_action('wp_enqueue_scripts', 'wp_enqueue_global_styles');
remove_action('wp_footer', 'wp_enqueue_global_styles', 1);
remove_action('wp_body_open', 'wp_global_styles_render_svg_filters');

add_filter('wp_speculation_rules_configuration', '__return_null');
