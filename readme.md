# Coffee Shop E-Commerce (MVP)

## Layout System (Paling Penting)
- `layouts` = template global (wrapper).
- `pages` = konten halaman.
- `partials` = komponen kecil (navbar, footer, sidebar).

Setiap page **harus** memakai salah satu layout, dan layout memakai `<%- body %>` untuk inject konten.

### Mapping Layout
- Customer pages (`views/pages/customer/*`) -> `views/layouts/main.ejs`
- Admin pages (`views/pages/admin/*`) -> `views/layouts/admin.ejs`
- Staff pages (`views/pages/staff/*`) -> `views/layouts/staff.ejs`

### Isi Tiap Layout
- `main.ejs` (Customer): navbar customer, footer, container utama, tanpa sidebar.
- `admin.ejs` (Admin): sidebar admin, topbar, container dashboard.
- `staff.ejs` (Staff): sidebar staff, container operasional untuk order processing.

## Konvensi Render EJS
Gunakan `express-ejs-layouts` dan tentukan layout pada `res.render`:

```js
res.render("pages/customer/home", { layout: "layouts/main", title: "Home" });
res.render("pages/admin/dashboard", { layout: "layouts/admin", title: "Admin Dashboard" });
res.render("pages/staff/dashboard", { layout: "layouts/staff", title: "Staff Dashboard" });
```

## Halaman Aktif Yang Sudah Dimigrasi
- Customer:
  - `/` -> `pages/customer/home.ejs`
  - `/login` -> `pages/customer/login.ejs`
  - `/register` -> `pages/customer/register.ejs`
- Admin (contoh mapping):
  - `/admin/dashboard` -> `pages/admin/dashboard.ejs`
- Staff (contoh mapping):
  - `/staff/dashboard` -> `pages/staff/dashboard.ejs`

Semua file di atas sudah memakai format content-only (tanpa `<html>`, `<head>`, `<body>`).

## Checklist Migrasi Bertahap (Halaman Non-Aktif)
1. Ubah page menjadi content-only.
2. Pindahkan elemen global ke `layouts`/`partials`.
3. Pastikan render pakai `layout` yang sesuai role.
4. Validasi tidak ada duplikasi navbar/footer/sidebar di page.

Template acuan content-only: `views/pages/_content-template.ejs`.

## Menjalankan Project
```bash
npm install
npm run start
```

## Catatan Backend
- Auth: session-only (`express-session`).
- API tetap tersedia pada prefix normal dan kompatibilitas `/api/*`.
- Domain inti: auth, product, category, cart, order, payment.

## Prompt Tambahan Untuk AI Agent
"Berikan jawaban yang terstruktur, fokus pada solusi yang bisa langsung dijalankan, sertakan langkah implementasi yang jelas, validasi risiko perubahan, dan akhiri dengan checklist hasil serta next step yang paling prioritas."


coffe-shop2
├── backend
│   ├── app.js
│   ├── config
│   │   ├── db.js
│   │   └── midtrans.js
│   ├── controllers
│   │   ├── authController.js
│   │   ├── cartController.js
│   │   ├── categoryController.js
│   │   ├── orderController.js
│   │   ├── paymentController.js
│   │   └── productController.js
│   ├── middleware
│   │   ├── authMiddleware.js
│   │   ├── csrfMiddleware.js
│   │   ├── roleMiddleware.js
│   │   └── uploadMiddleware.js
│   ├── models
│   │   ├── cart.js
│   │   ├── cartItem.js
│   │   ├── category.js
│   │   ├── index.js
│   │   ├── order.js
│   │   ├── orderItem.js
│   │   ├── payment.js
│   │   ├── product.js
│   │   └── user.js
│   ├── routes
│   │   ├── authRoutes.js
│   │   ├── cartRoutes.js
│   │   ├── categoryRoutes.js
│   │   ├── orderRoutes.js
│   │   ├── paymentRoutes.js
│   │   └── productRoutes.js
│   ├── server.js
│   ├── services
│   │   ├── authService.js
│   │   ├── cartService.js
│   │   ├── categoryService.js
│   │   ├── orderService.js
│   │   ├── paymentService.js
│   │   └── productService.js
│   ├── sockets
│   │   └── index.js
│   └── utils
│       ├── asyncHandler.js
│       ├── logger.js
│       └── renderAdmin.js
├── package-lock.json
├── package.json
├── public
│   ├── css
│   │   └── style.css
│   ├── images
│   └── js
│       ├── admin-orders.js
│       ├── admin-product-form.js
│       ├── admin-products.js
│       ├── customer-cart.js
│       └── reports.js
├── readme.md
├── test-setup.sh
└── views
    ├── layouts
    │   ├── admin.ejs
    │   ├── main.ejs
    │   └── staff.ejs
    ├── pages
    │   ├── _content-template.ejs
    │   ├── admin
    │   │   ├── categories
    │   │   │   └── categories.ejs
    │   │   ├── dashboard.ejs
    │   │   ├── orders
    │   │   │   ├── order-details.ejs
    │   │   │   └── order.ejs
    │   │   ├── products
    │   │   │   ├── product-form.ejs
    │   │   │   └── products.ejs
    │   │   ├── reports.ejs
    │   │   ├── settings.ejs
    │   │   └── users
    │   │       └── users.ejs
    │   ├── customer
    │   │   ├── cart.ejs
    │   │   ├── checkout.ejs
    │   │   ├── error.ejs
    │   │   ├── home.ejs
    │   │   ├── login.ejs
    │   │   ├── menu.ejs
    │   │   ├── order-history.ejs
    │   │   ├── order-success.ejs
    │   │   ├── order-tracking.ejs
    │   │   ├── product-detail.ejs
    │   │   └── register.ejs
    │   └── staff
    │       ├── dashboard.ejs
    │       ├── order-detail.ejs
    │       ├── orders.ejs
    │       └── stock.ejs
    └── partials
        ├── alerts.ejs
        ├── footer.ejs
        ├── navbar.ejs
        ├── sidebar-admin.ejs
        └── sidebar-staff.ejs