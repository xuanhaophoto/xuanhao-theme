<?php
// Nhập gói bảng giá bằng WP-CLI (Local): wp eval-file docs/nhap-goi-bang-gia.php
// Nội dung gói nằm ở inc/pricing-seed.php (đi kèm theme, để nút trong quản trị chạy được trên host).
if (!defined('ABSPATH')) exit;
require_once get_stylesheet_directory() . '/inc/pricing-seed.php';
echo implode("\n", xh_pricing_seed()) . "\n";
