# Ma trận Kiểm chứng (Verification Matrix): Isolate AI Voiceover to `feature/ai-voiceover`

| Requirement ID | Mô tả | File / Nhánh | Kiểm chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-ISO-001` | Gỡ sạch UI, hook, `/api/dubbing` và `sync-ai-dubbing` khỏi `main` | `Watch.jsx`, `Room.jsx`, `server.ts`, `socketHandler.ts` | `git grep` & Jest `dubbing.test.ts` | Verified ✅ |
| `REQ-ISO-002` | Không ảnh hưởng Native Audio, Custom Player, PiP, iOS FS, Room Sync, Auth, Security | Nhánh `main` | Backend Jest + Frontend Tests + `tsc` + `vite build` (`100% PASS`) | Verified ✅ |
| `REQ-ISO-003` | Toàn bộ code AI Thuyết Minh nằm gọn trong 1 commit độc lập trên nhánh `feature/ai-voiceover` | Nhánh `feature/ai-voiceover` | Git diff & Branch verification | Verified ✅ |
