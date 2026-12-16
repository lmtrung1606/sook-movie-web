# Thiết kế Kỹ thuật (Design): Tách Nhánh `feature/ai-voiceover` Không Gây Xung Đột

1. Thực hiện gỡ phẫu thuật (surgical removal) riêng các file và đoạn ghép nối của AI Thuyết Minh trên `main` -> tạo commit `C_remove`.
2. Tạo nhánh `feature/ai-voiceover` từ `main` (`C_remove`) và tạo commit đảo ngược `C_remove` (`feat(ai-voiceover): standalone AI Voiceover dubbing feature`) -> đảm bảo nhánh `feature/ai-voiceover` chứa đúng 1 commit duy nhất mang trọn vẹn 100% tính năng AI Thuyết Minh trên nền code mới nhất.
