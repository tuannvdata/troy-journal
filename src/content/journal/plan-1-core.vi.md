---
title: "Lõi của Troy đã chạy: nạp tài liệu, tìm kiếm, trả lời có trích nguồn"
date: 2026-12-16
tag: "Plan 1"
summary: "12 nhiệm vụ, 41 test. Một review độc lập bắt được 4 lỗi quan trọng — trong đó có việc từ phổ biến như “là”, “của” khiến Troy tưởng đã tìm thấy tài liệu."
---

Plan 1 dựng phần lõi phía sau của Troy: đọc tài liệu trên máy, chia đoạn theo tiêu đề, tạo embedding, lưu vào kho vector và trả lời câu hỏi kèm trích nguồn.

## Những gì đã chạy
- Nạp file và thư mục theo dõi, bỏ qua file không đổi.
- Hàng đợi tiến trình: tối đa 2 việc cùng lúc, tự thử lại, tạm dừng khi đang trò chuyện.
- Tìm kiếm kết hợp ngữ nghĩa + từ khoá.
- Trò chuyện qua WebSocket, phát sự kiện để khối cầu đổi trạng thái.

## Điều học được
Review cuối phát hiện: chỉ cần trùng một từ phổ biến như “là” là tìm theo từ khoá đã “thấy” tài liệu — Troy sẽ trích nguồn không liên quan. Giờ việc “tìm thấy” do độ tương đồng ngữ nghĩa quyết định; từ khoá chỉ giúp xếp hạng.
