# Flower Animator

Panel ScriptUI cho After Effects: copy / dán keyframe, effects, Layer Styles giữa các layer và animate các cặp hoa → ô.

## Cài đặt (một lần)

1. Tải [Flower_Animator.jsx](https://raw.githubusercontent.com/horynhoang/flower-animator/main/Flower_Animator.jsx) (chuột phải > Lưu liên kết).
2. Chép vào `Adobe After Effects <phiên bản>/Support Files/Scripts/ScriptUI Panels`. Xoá bản `FlowerAnimator` cũ nếu có.
3. Trong Preferences, bật **Allow Scripts to Write Files and Access Network**.
4. Mở lại After Effects, chọn panel trong menu **Window**.

Panel tự kiểm tra bản mới mỗi ngày một lần khi bạn dùng nó, hoặc bấm **Check for Update**.

## Phát hành bản mới

1. Sửa `src/Flower_Animator.src.jsx` và tăng số `VERSION`.
2. Chạy `python build.py` để tạo lại `Flower_Animator.jsx`.
3. Đẩy lên nhánh `main`.
