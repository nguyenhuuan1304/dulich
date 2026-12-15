Hãy viết code tích hợp Facebook Messenger Webhook vào dự án NestJS hiện tại của tôi để xử lý tin nhắn từ Fanpage, tự động hỏi nhu cầu và xin số điện thoại, sau đó lưu / bắn dữ liệu về CMS.

Yêu cầu chi tiết:

Cấu trúc module NestJS (FacebookWebhookModule):

Tạo FacebookWebhookController, FacebookWebhookService, và các DTO tương ứng.

Đọc biến môi trường qua ConfigService (hoặc process.env): FB_VERIFY_TOKEN, FB_PAGE_ACCESS_TOKEN, FB_APP_SECRET, FB_GRAPH_VERSION (mặc định v21.0), và tùy chọn CMS_LEAD_WEBHOOK_URL / CMS_LEAD_API_KEY (nếu gửi qua HTTP) hoặc gọi thẳng LeadsService nội bộ trong NestJS.

Xác minh Webhook (GET /webhook/facebook):

Nhận query hub.mode, hub.verify_token, hub.challenge.

Kiểm tra hub.mode === 'subscribe' và hub.verify_token === FB_VERIFY_TOKEN, trả về plain text nguyên văn hub.challenge với status 200. Nếu sai token thì trả về 403.

Nhận sự kiện tin nhắn (POST /webhook/facebook):

Trả về status 200 OK (ví dụ 'EVENT_RECEIVED') nhanh chóng để tránh Meta timeout/gửi lặp, xử lý logic bất đồng bộ an toàn (có try/catch log lỗi, không làm sập server).

Hỗ trợ xác thực chữ ký x-hub-signature-256 nếu có cấu hình FB_APP_SECRET (lưu ý raw body nếu cần).

Duyệt entry[].messaging[], bỏ qua nếu message.is_echo === true hoặc không có message.text.

Luồng hội thoại & bắt SĐT:

Dùng Regex nhận diện số điện thoại Việt Nam (ví dụ 03/05/07/08/09 hoặc +84..., có thể có khoảng trắng/dấu chấm/gạch ngang, chuẩn hóa về dạng 0xxxxxxxxx khi lưu).

Nếu tin nhắn CHƯA có SĐT: Lưu tạm nhu cầu/tin nhắn đầu của senderId (PSID) trong bộ nhớ/Map (hoặc abstraction dễ thay bằng Redis) và gọi Facebook Send API (POST [https://graph.facebook.com/](https://graph.facebook.com/){version}/me/messages?access_token=...) để trả lời thân thiện: hỏi khách đang cần hỗ trợ gì và xin số điện thoại để tư vấn nhanh.

Nếu tin nhắn ĐÃ có SĐT: Gửi tin nhắn xác nhận cho khách qua Send API rằng đã nhận SĐT và sẽ liên hệ sớm. Đồng thời đưa dữ liệu lead (psid, phone, message, firstMessage nếu có, source: 'facebook_fanpage', createdAt) về CMS (gọi service nội bộ của CMS nếu có hoặc gọi HTTP POST tới API CMS).

Code sạch, chuẩn TypeScript:

Dùng axios hoặc fetch (có timeout hợp lý), có comment rõ ràng ở các chỗ cần điền cấu hình hoặc nối với module CMS hiện có.
