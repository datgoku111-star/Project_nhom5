# Online Booking NextJs Template: Chisfis

Welcome to **Chisfis**, a responsive Nextjs template theme tailored for Online booking, Listing, Real Estate, and booking systems. Whether you're running an accommodation service, travel experience, cruise, car rental, real estate, or a travel agency, Chisfis has got you covered.

![Chisfis Banner](https://i.ibb.co/JqPfydC/b-landing.png) 

## 🌟 Features

- **Responsive Design**: Modern and fresh design across all devices.
- **Booking & Listing**: Dedicated templates for booking and listing.
- **30+ Pages**: A plethora of pages to suit all your needs.
- **Tailwindcss v3.x**: Built on the latest version for a sleek design.
- **Dark & Light Modes**: Switch between themes seamlessly.
- **Latest Tech Stack**: NextJs 13.4.x (`app` directory), Typescript, and TailwindCss.
- **React Ecosystem**: HeadlessUI components, React v.18.x, Google Map React, React-datepicker, and more.
- **Code Quality**: Proptypes checking, React hooks, and Prettier for a consistent codebase.
- **Interactive Components**: Over 8 listing cards, modal gallery, checkout pages, and more.
- **Built-in React Packages**: A collection of essential packages for a smooth development experience.

## 📦 In The Box

- Full source code of the theme.
- All React component files.
- CSS & SCSS source codes.
- All plugins & libraries.
- Comprehensive documentation.

## 🚀 Getting Started

1. Clone the repository.
2. Navigate to the `app` directory.
3. Install dependencies using `npm install` or `yarn install`.
4. Run the development server using `npm run dev` or `yarn dev`.
5. Explore the documentation for more details.

### Chatbot configuration

The hotel chatbot uses Groq for model inference and Supabase as its only hotel data source. Add these variables to `.env.local`:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

`GROQ_MODEL` is optional and defaults to `openai/gpt-oss-20b`. Keep the API key server-side and do not commit `.env.local`. The chatbot request intentionally does not enable Groq browser search or other external tools.

## 🙏 Acknowledgements

A big shoutout to all the libraries, plugins, and assets that made this project possible.

## 📋 HSRM Project Status & Completed TODOs
- [x] **TODO 1 (Billing & Invoicing)**: Bổ sung phần tiếp tân khi khách hàng đặt phòng xong thì có hóa đơn gửi về cho tiếp tân và khi khách đăng ký thêm dịch vụ trải nghiệm, đặt xe, đặt đồ ăn thì tích thêm vào hóa đơn (Resolved in Issue #27).
- [x] **TODO 2 (Front Desk Operations)**: Xử thêm ở luồng lễ tân: Tìm nhanh theo Tên khách, Mã đặt phòng (Booking ID), hoặc Số điện thoại. Xác nhận thông tin: Kiểm tra lại loại phòng, thời gian lưu trú, các yêu cầu đặc biệt. Nhấn "Check-in", trạng thái phòng chuyển từ "Đặt trước" sang "Đang ở" (Resolved in Issue #18 / PR #18).
- [x] **TODO 2 (Kitchen / Chef Role Operations)**: Phân thêm luồng Chef riêng biệt (`/dashboard/kitchen` & `/orders`), phân quyền truy cập route chuyên biệt (`ADMIN`, `KITCHEN`, `RECEPTIONIST`), lọc nghiệp vụ ăn uống `FOOD & BEVERAGE` (bỏ qua giặt là/dịch vụ khác), và tích hợp âm thanh thông báo (`Sound Alerts`) theo thời gian thực khi có đơn mới (Resolved in Issue #24 / PR #24 / #12).
- [x] **TODO 1**: Cập nhật trạng thái phòng: Quản lý luồng buồng phòng (DIRTY -> CLEANING -> AVAILABLE), thời gian dọn phòng trực quan, và luồng lễ tân tự động chuyển DIRTY khi Checkout hoặc ghi đè khẩn cấp (Resolved in Issue #10 / PR #10).
- [x] **TODO 3**: Kiểm tra phòng trống: Truy vấn Database để tìm các phòng thuộc hạng phòng khách chọn có trạng thái Available và không dính lịch đặt nào trong khoảng ngày [Check-in, Check-out] (Resolved in Issue #5 / PR #5).

---

Crafted with ❤️ by [Hamed Hasan](https://github.com/Hamed-Hasan). Connect with me on [LinkedIn](https://www.linkedin.com/in/hamed-hasan).
