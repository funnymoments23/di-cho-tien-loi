# Đi chợ tiện lợi

Bài tập lớn môn **IT4788 – Phát triển ứng dụng đa nền tảng**.

Ứng dụng di động đa nền tảng giúp quản lý danh sách đi chợ, theo dõi thực phẩm trong tủ lạnh,
nhắc nhở trước khi hết hạn, lên kế hoạch bữa ăn và lưu công thức nấu ăn — chia sẻ trong nhóm gia đình.

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Mobile app | React Native + Expo + TypeScript |
| Backend | Node.js + Express + MongoDB (Mongoose) |
| Web admin | React + Vite + Ant Design |
| Lưu ảnh | Cloudinary |
| Push notification | Expo Push Notification Service |

## Cấu trúc kho mã

```
di-cho-tien-loi/
├── docs/        # tài liệu thiết kế
├── server/      # backend Node.js + Express
├── mobile/      # ứng dụng React Native + Expo (xem mobile/BUILD.md)
└── admin/       # trang quản trị web React + Vite + Ant Design (xem admin/README.md)
```

## Tiến độ

### Đã làm — backend (`server/`)

- Khởi tạo project Node.js (Express 5, Mongoose, Joi, JWT, bcryptjs, multer, node-cron, nodemailer).
- Kết nối MongoDB qua `MONGODB_URI` ([database.js](../server/src/config/database.js)); script kiểm tra kết nối `scripts/test-db.js`.
- Dựng `app.js` với CORS, parse JSON/urlencoded; endpoint `GET /it4788/health`.
- Khuôn response thống nhất `{ code, message, data }`:
  - `constants/responseCode.js`: bảng mã response (code 5 chữ số, HTTP status, message) theo đề.
  - `utils/response.js` (`sendSuccess`, `fail`) và `utils/AppError.js`.
  - `middlewares/error.middleware.js`: xử lý 404 và lỗi tập trung (kể cả JSON sai định dạng).
- Model `User` ([user.models.js](../server/src/models/user.models.js)): email, mật khẩu, tên, username, avatar, giới tính, ngày sinh, ngôn ngữ, múi giờ, device token, xác minh email, refresh token, role (`user`/`admin`), `isActive`/`lockedAt` (admin khoá tài khoản), `groupId`.
- **Nhóm API Auth** (`routes/user.route.js`): 8 endpoint chạy được trên Postman.
  - `POST /it4788/user` — đăng ký, gửi mã 6 số qua email (`00035`).
  - `POST /it4788/user/verify-email` — nhập `{ code, token }` (`00058`).
  - `POST /it4788/user/send-verification-code` — gửi lại mã (`00048`; tài khoản đã xác minh trả `00058`).
  - `POST /it4788/user/login` — trả `user` + access token 1h + refresh token 7 ngày (`00047`).
  - `POST /it4788/user/refresh-token` — rotate refresh token (`00065`).
  - `POST /it4788/user/logout` — yêu cầu Bearer token, thu hồi refresh token (`00050`).
  - `POST /it4788/user/forgot-password` — gửi mã 6 số qua email, trả `resetToken` hạn 10 phút (`00048`; email không tồn tại `00036`).
  - `POST /it4788/user/reset-password` — `{ code, token, newPassword }`, đặt mật khẩu mới và thu hồi refresh token cũ (`00068`; mã sai/hết hạn `00067`, mật khẩu mới sai định dạng `00066`, trùng mật khẩu cũ `00073`; API bổ sung, xem [tài liệu 02](02-GOP-Y-DAC-TA-API.md) mục 3.7).
  - Nền tảng: `utils/jwt.js` (secret riêng cho access/refresh; verify + reset token có secret riêng hoặc dùng chung access secret, `typ` chống dùng lẫn token, lưu refresh token dạng SHA-256), `middlewares/auth.middleware.js`, `middlewares/validate.middleware.js` (Joi → mã lỗi của đề), `utils/email.js` (Nodemailer; thiếu SMTP ở dev thì in mã ra console).
  - Rate limit in-memory cho đăng ký / đăng nhập / gửi mã / xác minh email / quên mật khẩu (`middlewares/rateLimit.middleware.js`), vượt ngưỡng trả `00024`.
- **Kiểm thử tự động nhóm API Auth**: 49 test (Jest + Supertest + MongoDB in-memory), chạy `npm test`; quên mật khẩu có thêm 20 test riêng ở `tests/forgot-password.test.js`.
- **Nhóm API Tài khoản** (`GET/PUT/DELETE /it4788/user`, `POST /it4788/user/change-password`, `PUT /it4788/user/device-token`) — xem chi tiết bên dưới.
  - `GET /user` — xem hồ sơ của chính mình (`00089`).
  - `PUT /user` — sửa `name`, `username`, `gender`, `birthday`, `language`, `timezone`, `avatar` (`00086`); nhận JSON hoặc `multipart/form-data` với ảnh ở field `image`; Joi loại bỏ `email`/`role`/`isVerified` nên không thể tự nâng quyền.
  - `DELETE /user` — xoá tài khoản (`00092`).
  - `POST /user/change-password` — kiểm tra mật khẩu cũ (`00072`), không trùng mật khẩu cũ (`00073`), thành công `00076` và thu hồi refresh token cũ.
  - `PUT /user/device-token` — cập nhật Expo push token (API bổ sung, xem [tài liệu 02](02-GOP-Y-DAC-TA-API.md) mục 3.4).
- **Nhóm API Nhóm gia đình** (`routes/group.route.js`): 6 endpoint.
  - `POST /user/group` — tạo nhóm với body `{ groupName }`, người tạo thành trưởng nhóm (`00095`; đã có nhóm `00093`, thiếu tên `00094`).
  - `GET /user/group` — xem nhóm và danh sách thành viên (`00098`; chưa vào nhóm `00096`).
  - `GET /user/group/info` — tên nhóm, trưởng nhóm, số thành viên (API bổ sung, mục 4.4 tài liệu 02).
  - `POST /user/group/add` — trưởng nhóm thêm thành viên bằng `username` (`00102`; thiếu username `00100`, không tồn tại/đã có nhóm `00099`, không phải trưởng nhóm `00101`).
  - `DELETE /user/group` — trưởng nhóm xoá thành viên bằng `username` trong body, hoặc `DELETE /user/group/:username` (`00106`; thiếu username `00107`, không phải trưởng nhóm `00104`, người không thuộc nhóm `00103`, không xoá được trưởng nhóm `00105`).
  - `POST /user/group/leave` — thành viên tự rời nhóm; nếu trưởng nhóm rời thì tự chuyển quyền cho thành viên còn lại, người cuối cùng rời thì xoá nhóm (`00108`).
  - Nền tảng: model `Group` (`name`, `adminId`, `members`), middleware `groupAdmin`, serializer `toPublicGroup`; xoá tài khoản cũng gỡ user khỏi nhóm và chuyển quyền trưởng nhóm nếu cần.
- **Nhóm API Danh mục** (`routes/admin.route.js`, 4 endpoint) — danh mục dùng chung toàn hệ thống, do admin quản lý.
  - `GET /admin/category` — lấy danh sách danh mục (`00129`); mọi tài khoản đã đăng nhập đều xem được.
  - `POST /admin/category` — tạo danh mục với body `{ name }` (`00135`; thiếu tên `00131`, trùng tên `00132`).
  - `PUT /admin/category` — đổi tên với body `{ name, newName }` (`00141`; thiếu trường `00136`, trùng tên cũ `00137`, không tìm thấy `00138`, tên mới đã tồn tại `00138`).
  - `DELETE /admin/category` — xoá theo body `{ name }` hoặc `DELETE /admin/category/:name` (`00146`; thiếu tên `00142`, không tìm thấy `00143`, còn thực phẩm tham chiếu `00407`).
- **Nhóm API Đơn vị đo** (`routes/admin.route.js`, 4 endpoint) — đơn vị đo dùng chung toàn hệ thống, do admin quản lý.
  - `GET /admin/unit` — lấy danh sách đơn vị (`00110`).
  - `POST /admin/unit` — tạo đơn vị với body `{ name }` (`00116`; thiếu tên `00112`, trùng tên `00113`).
  - `PUT /admin/unit` — đổi tên với body `{ name, newName }` (`00122`; thiếu trường `00117`, trùng tên cũ `00118`, không tìm thấy `00119`, tên mới đã tồn tại `00113`).
  - `DELETE /admin/unit` — xoá theo body `{ name }` hoặc `DELETE /admin/unit/:name` (`00128`; thiếu tên `00123`, không tìm thấy `00125`, còn thực phẩm tham chiếu `00408`).
  - Nền tảng: model `Category`/`Unit` (tên unique, trim, tối đa 50 ký tự), middleware `admin.middleware.js` (role `admin`, từ chối `00017`), serializer `toPublicLookup`.
- **Nhóm API Quản trị người dùng** (`routes/admin.route.js`, 5 endpoint) — admin quản lý tài khoản người dùng; phần bổ sung vì đặc tả API gốc không có endpoint nào.
  - `GET /admin/user` — danh sách có lọc `keyword`, `role`, `status`, `isVerified`, `groupId` và phân trang `page`/`limit` (`00387`; query sai `00394`).
  - `GET /admin/user/:id` — chi tiết một tài khoản, kèm `groupName` (`00388`; id sai `00393`, không tìm thấy `00392`).
  - `PUT /admin/user/:id` — sửa hồ sơ, `role`, `isVerified` (`00389`; body rỗng `00395`, dữ liệu sai `00396`/`00077`, email trùng `00397`, username trùng `00398`, tự hạ quyền `00399`, hạ quyền admin cuối cùng `00411`).
  - `PATCH /admin/user/:id/status` — khoá / mở khoá với `{ isActive }` (`00390`; thiếu/sai `isActive` `00402`, tự khoá `00400`, khoá admin cuối cùng `00411`).
  - `DELETE /admin/user/:id` — xoá tài khoản, gỡ khỏi nhóm và chuyển quyền trưởng nhóm nếu cần (`00391`; tự xoá `00401`, xoá admin cuối cùng `00411`, không tìm thấy `00392`).
  - `DELETE /user` — tài khoản admin cuối cùng không được tự xoá (`00411`); cần tạo/nâng quyền admin khác trước.
  - Nền tảng: `User.isActive`/`lockedAt`; `auth.middleware.js` đọc lại `role`/`isActive` từ DB mỗi request nên khoá tài khoản và đổi quyền có hiệu lực ngay; đăng nhập / refresh token của tài khoản bị khoá trả `00403`; serializer `toAdminUser`.
- **Nhóm API Thực phẩm** (`routes/food.route.js`, 5 endpoint) — danh mục thực phẩm riêng của từng nhóm, tên duy nhất trong phạm vi nhóm.
  - `GET /food` — danh sách thực phẩm của nhóm, kèm `categoryName`/`unitName` (`00188`; chưa vào nhóm `00185`).
  - `GET /food/search` — tìm theo `keyword` (không phân biệt hoa/thường) và/hoặc `categoryName` (`00188`).
  - `POST /food` — tạo với body `{ foodName, categoryName, unitName }`, nhận JSON hoặc `multipart/form-data` với ảnh ở field `image` (`00160`; thiếu trường `00147`, tên không hợp lệ `00148`, thiếu danh mục `00149`, thiếu đơn vị `00150`, trùng tên `00151`, đơn vị không tồn tại `00153`, danh mục không tồn tại `00155`, chưa vào nhóm `00156`, ảnh lỗi `00158`).
  - `PUT /food` — sửa bằng `{ foodName, newName?, newCategory?, newUnit?, image? }` (`00178`; thiếu `foodName` `00161`, tên không hợp lệ `00162`, không có trường cập nhật `00163`, danh mục/đơn vị/tên mới không hợp lệ `00164`–`00166`, không tìm thấy hoặc không có quyền `00167`, đơn vị mới không tồn tại `00169`, danh mục mới không tồn tại `00171`, tên mới trùng `00173`).
  - `DELETE /food` — xoá theo body `{ foodName }` hoặc `DELETE /food/:id` (`00184`; thiếu tên `00179`, không tìm thấy `00180`, không có quyền `00181`).
  - Quyền: mọi thành viên được tạo; chỉ người tạo hoặc trưởng nhóm được sửa/xoá. Ảnh lưu trên Cloudinary (trường `image` là URL `https://res.cloudinary.com/...`).
- **Nhóm API Tủ lạnh** (`routes/fridge.route.js`, 5 endpoint) — thực phẩm đang có trong tủ của nhóm, mỗi thực phẩm chỉ một mục trong tủ.
  - `GET /fridge` — danh sách đồ trong tủ kèm tên/danh mục/đơn vị của thực phẩm, sắp xếp theo hạn sử dụng gần nhất (`00228`; chưa vào nhóm `00225`).
  - `GET /fridge/item?foodName=` — xem một mục theo tên thực phẩm (`00237`; thiếu tên `00229`, thực phẩm không tồn tại `00230`, thuộc nhóm khác `00232`, chưa có trong tủ `00234`).
  - `POST /fridge` — thêm với body `{ foodName, quantity, useWithin, location?, note? }` (`00202`; tên không hợp lệ `00190`, hạn không hợp lệ `00191`, số lượng không hợp lệ `00192`, ghi chú không hợp lệ `00193`, thực phẩm không tồn tại `00194`, chưa vào nhóm `00196`, thực phẩm thuộc nhóm khác `00198`, đã có trong tủ `00199`).
  - `PUT /fridge` — sửa bằng `{ itemId, newFoodName?, newUseWithin?, newQuantity?, newNote?, newLocation? }` (`00216`; thiếu `itemId`/không có trường cập nhật `00204`, hạn/số lượng/ghi chú/tên mới không hợp lệ `00205`, `00206`, `00207`, `00209`, chưa vào nhóm `00210`, mục thuộc nhóm khác `00212`, mục không tồn tại `00213`, tên mới không tồn tại `00214`).
  - `DELETE /fridge` — xoá theo body `{ foodName, reason? }` hoặc `DELETE /fridge/:itemId` (`00224`; thiếu tên `00217`, thực phẩm không tồn tại `00218`, không có quyền `00219`, chưa có trong tủ `00221`).
  - Trường `location` (ngăn mát / ngăn đá / cánh tủ / ngoài tủ) là bổ sung theo đề mục B.3 ([tài liệu 02](02-GOP-Y-DAC-TA-API.md) mục 3.6). Đổi `useWithin` sẽ đặt lại `isNotified` để cron nhắc hết hạn gửi lại. Xoá thực phẩm cũng xoá mục tủ lạnh tham chiếu.
  - `GET /food/search` đã hỗ trợ thêm `inFridge=true|false`.
- **Nhóm API Đi chợ** (`routes/shopping.route.js`, 8 endpoint) — danh sách đi chợ của nhóm và các món cần mua; trưởng nhóm tạo/sửa/xoá, mọi thành viên xem và tick đã mua.
  - `POST /shopping` — trưởng nhóm tạo danh sách với `{ name, assignToUsername, note?, date? }` (`00249`; thiếu tên `00239`, thiếu người được giao `00240`, ghi chú/ngày sai định dạng `00241`/`00242`, không phải trưởng nhóm `00243`, username không tồn tại `00245`, người được giao thuộc nhóm khác `00246`).
  - `PUT /shopping` — sửa `{ listId, newName?, newAssignToUsername?, newNote?, newDate? }` (`00266`; thiếu `listId` `00251`, không có trường cập nhật `00252`, tên/người được giao/ghi chú/ngày mới sai `00253`–`00256`, không phải trưởng nhóm `00258`, danh sách không tồn tại `00260`, thuộc nhóm khác `00261`, người được giao mới không tồn tại `00262`, khác nhóm `00263`).
  - `DELETE /shopping` — xoá danh sách theo `{ listId }` hoặc `DELETE /shopping/:listId` và xoá luôn các món bên trong (`00275`; thiếu `listId` `00268`, không phải trưởng nhóm `00270`, không tìm thấy `00272`, thuộc nhóm khác `00273`).
  - `POST /shopping/task` — thêm mảng `{ listId, tasks: [{ foodName, quantity }] }` (`00287`; thiếu `listId` `00277`, thiếu mảng `00278`, mảng sai `00279`, không phải trưởng nhóm `00281`, danh sách không tồn tại `00283`, thuộc nhóm khác `00284`, thực phẩm không có `00285`, trùng món `00285x`).
  - `GET /shopping/task` (và `GET /shopping`) — danh sách đi chợ của nhóm kèm món, số món và số món đã mua (`00292`; chưa vào nhóm `00288`).
  - `PUT /shopping/task` — sửa `{ taskId, newFoodName?, newQuantity? }` (`00312`; thiếu `taskId` `00301`, không có trường cập nhật `00302`, tên/số lượng mới sai `00303`/`00304`, không phải trưởng nhóm `00307`, món/thực phẩm không tồn tại `00306`/`00308`, trùng món `00309`).
  - `DELETE /shopping/task` — xoá món theo `{ taskId }` hoặc `DELETE /shopping/task/:taskId` (`00299`; thiếu `taskId` `00294`, không phải trưởng nhóm `00297`, không tìm thấy `00296`).
  - `PATCH /shopping/task/:taskId/complete` — API bổ sung đánh dấu đã mua với `{ isCompleted }` (`00312`; mọi thành viên trong nhóm đều tick được — [tài liệu 02](02-GOP-Y-DAC-TA-API.md) mục 3.5).
  - Nền tảng: model `ShoppingList` (`name`, `groupId`, `assignedTo`, `note`, `date`, `createdBy`) và `Task` (`listId`, `foodId`, `quantity`, `isCompleted`), unique `{ listId, foodId }`; serializer `toPublicShoppingList`/`toPublicTask`.
- **Nhóm API Bữa ăn** (`routes/meal.route.js`, 5 endpoint) — lịch bữa ăn sáng/trưa/tối của nhóm; chỉ trưởng nhóm lập/sửa/xoá.
  - `GET /meal` — lịch bữa ăn, lọc `?date=YYYY-MM-DD` hoặc `?from=&to=` (`00348`; chưa vào nhóm `00345`).
  - `GET /meal/suggestion` — gợi ý công thức từ nguyên liệu còn hạn trong tủ; xếp hạng theo số nguyên liệu khớp rồi theo hạn sử dụng gần nhất, trả kèm `reason`, `matchedIngredients`, `missingIngredients` (API bổ sung, [tài liệu 02](02-GOP-Y-DAC-TA-API.md) mục 3.2).
  - `POST /meal` — `{ foodName, timestamp, name }` (`00322`; thiếu trường `00313`, tên món/bữa sai `00314`/`00316`, ngày sai `00315`, thực phẩm không tồn tại `00317`, không phải trưởng nhóm `00319`).
  - `PUT /meal` — `{ planId, newFoodName?, newTimestamp?, newName? }` (`00344`; thiếu `planId` `00332`, không có trường cập nhật `00333`, trường mới sai `00334`–`00336`, không tìm thấy `00337`, không phải trưởng nhóm `00339`, thực phẩm mới không tồn tại `00341`).
  - `DELETE /meal` — `{ planId }` hoặc `DELETE /meal/:planId` (`00330`; thiếu `planId` `00323`, sai định dạng `00324`, không tìm thấy `00325`, không phải trưởng nhóm `00327`).
  - Nền tảng: model `MealPlan` (`groupId`, `foodId`, `timestamp`, `name`), index `{ groupId, timestamp }`; tên bữa được chuẩn hoá về `sáng`/`trưa`/`tối`.
- **Nhóm API Công thức** (`routes/recipe.route.js`, 4 endpoint) — công thức nấu ăn gắn với thực phẩm của nhóm; mọi thành viên quản lý.
  - `GET /recipe` — danh sách công thức, lọc `?foodId=` (đặc tả) hoặc `?foodName=` (`00378`; chưa vào nhóm `00096`).
  - `POST /recipe` — `{ name, description, htmlContent, ingredients?, foodName? }` (`00357`; thiếu trường `00349`, tên/mô tả/HTML sai `00351`–`00353`, thực phẩm không tồn tại `00354`). `foodName` không bắt buộc; `ingredients` là mảng `{ foodName, quantity }` (tối đa 50).
  - `PUT /recipe` — `{ recipeId, newFoodName?, newName?, newDescription?, newHtmlContent?, newIngredients? }` (`00370`; thiếu `recipeId` `00359`, không có trường cập nhật `00360`, trường mới sai `00361`–`00364`, không tìm thấy `00365`, thực phẩm mới không tồn tại `00367`).
  - `DELETE /recipe` — `{ recipeId }` hoặc `DELETE /recipe/:recipeId` (`00376`; thiếu `recipeId` `00371`, sai định dạng `00372`, không tìm thấy `00373`).
  - Nền tảng: model `Recipe` (`foodId` có thể null, `groupId`, `name`, `description`, `htmlContent`, `ingredients[]`), serializer `toPublicRecipe` trả kèm tên và đơn vị từng nguyên liệu (không trả ảnh); xoá thực phẩm hoặc xoá nhóm cũng dọn kế hoạch bữa ăn / công thức liên quan, đồng thời gỡ thực phẩm khỏi nguyên liệu các công thức khác.
- **Nhóm API Báo cáo** (`routes/report.route.js`, 5 endpoint) — thống kê theo đề mục B.6, ghi nhận dữ liệu theo hướng "sự kiện tối thiểu" (phương án B).
  - `GET /report/overview?from=&to=` — gộp số liệu mua sắm / tiêu thụ / lãng phí / tủ lạnh trong một request (`00380`; chưa vào nhóm `00385`, khoảng ngày sai `00386`).
  - `GET /report/shopping?from=&to=` — số danh sách, số món tạo trong kỳ, số món đã mua trong kỳ (kể cả món tạo từ trước), `createdCompletedItems`, tỉ lệ hoàn thành của món tạo trong kỳ, chuỗi theo ngày, theo danh mục và người được giao (`00381`).
  - `GET /report/consumption?from=&to=` — thực phẩm dùng hết trước hạn, theo ngày / thực phẩm / danh mục (`00382`).
  - `GET /report/waste?from=&to=` — thực phẩm hết hạn hoặc bị bỏ, gồm cả mục đã hết hạn nhưng còn trong tủ; tỉ lệ lãng phí trên tổng lượng đã xử lý (`00383`).
  - `GET /report/fridge` — ảnh chụp tủ hiện tại: tổng món, sắp hết hạn, đã hết hạn, theo vị trí / danh mục (`00384`).
  - Nền tảng: thêm `Task.completedAt` (đặt khi tick, xoá khi bỏ tick) và model `FridgeEvent` ghi lại mỗi lần mục rời tủ với `action` `consumed` / `expired` / `discarded`. `DELETE /fridge` nhận thêm `reason` tuỳ chọn (`00226`); không gửi thì suy ra theo hạn sử dụng. Xoá thực phẩm hoặc xoá nhóm cũng ghi `FridgeEvent` trước khi dọn dữ liệu để báo cáo không mất lịch sử; mục đã hết hạn còn trong tủ vẫn được tính vào `/report/waste`.
  - Quy ước báo cáo: `from` / `to` dạng `YYYY-MM-DD`, mặc định 30 ngày gần nhất, tối đa 366 ngày, tính ngày theo giờ Việt Nam; mọi số liệu giới hạn trong nhóm của người đang đăng nhập. Lịch sử tiêu thụ / lãng phí chỉ có từ thời điểm bật tính năng — dữ liệu xoá trước đó không tái tạo được.
- **Nhắc thực phẩm sắp hết hạn** (`jobs/expiryChecker.job.js`, `utils/pushNotification.js`) — cron chạy 08:00 mỗi ngày (giờ Việt Nam).
  - Quét `fridgeitems` có `isNotified = false` và `expiryDate` trong 3 ngày tới (đổi bằng `EXPIRY_NOTIFY_DAYS`).
  - Gom theo nhóm, gửi một thông báo tóm tắt qua Expo Push tới mọi `deviceToken` của thành viên; chia lô 100 message/request.
  - Chỉ đánh dấu `isNotified = true` khi gửi thành công ít nhất một thiết bị; nhóm chưa có token hoặc lỗi mạng sẽ được thử lại lần sau. Sửa `useWithin` đặt lại cờ để nhắc lại.
  - Chạy thử thủ công: `npm run expiry:check`; cấu hình `EXPO_PUSH_URL`, `EXPO_ACCESS_TOKEN`, `EXPIRY_CRON_SCHEDULE`, `EXPIRY_CRON_TIMEZONE`, `EXPIRY_NOTIFY_DAYS` trong `.env`.
- **Lưu ảnh trên Cloudinary** (`config/cloudinary.js`, `middlewares/upload.middleware.js`) — ảnh đại diện và ảnh thực phẩm upload trực tiếp lên Cloudinary, DB chỉ lưu URL `https://res.cloudinary.com/...`.
  - Multer giữ ảnh trong RAM (tối đa 5MB, chỉ nhận `image/*`) rồi đẩy lên bằng `upload_stream`; không ghi xuống đĩa nên deploy lại không mất ảnh.
  - Ảnh đại diện được crop vuông 500×500 (ưu tiên khuôn mặt), ảnh thực phẩm giới hạn chiều rộng 1000px.
  - Cấu hình `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` trong `.env`.
- **Nhật ký hệ thống** (`models/log.models.js`, `middlewares/audit.middleware.js`, `utils/logger.js`) — admin xem lại các thao tác ghi/sửa/xoá (đề mục B.7).
  - `GET /admin/logs` — lọc `action`, `entity`, `userId`, `groupId`, `from`, `to`; phân trang `page` / `limit` (tối đa 100), mới nhất trước (`00109`; query sai `00405`, khoảng ngày sai `00406`).
  - Audit middleware tự ghi log sau mỗi request `POST` / `PUT` / `PATCH` / `DELETE` thành công: `action` (`CREATE` / `UPDATE` / `DELETE`), `entity`, `entityId`, `userId`, `groupId`, `detail`. Không ghi GET, request lỗi, đăng nhập/đăng ký, logout hay cập nhật device token.
  - Ghi log không làm hỏng nghiệp vụ chính: lỗi ghi log chỉ in cảnh báo, response vẫn thành công.
- **Phân trang danh sách** — `GET /food`, `/food/search`, `/fridge`, `/shopping`, `/shopping/task`, `/meal`, `/recipe` nhận thêm `?page=&limit=` (limit 1–100). Khi có tham số, `data` là `{ items, total, page, limit, totalPages }`; không truyền thì giữ nguyên response mảng cũ để tương thích client.
- **Tạo tài khoản admin** (`scripts/seed-admin.js`) — `npm run seed:admin` tạo mới hoặc nâng quyền tài khoản theo `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_USERNAME` trong `.env`; tài khoản đã có được giữ `groupId`/`deviceToken` và được mở khoá, đặt lại mật khẩu, gán `role = admin`.
- **Dữ liệu mẫu cho dev/demo** (`scripts/seed-sample-data.js`) — `npm run seed` upsert đủ 12 collection (user, nhóm, danh mục, đơn vị, thực phẩm, tủ lạnh, lịch sử tủ, bữa ăn, công thức, đi chợ, task, nhật ký), chạy lại không tạo trùng; `npm run seed:reset` xóa dữ liệu seed cũ rồi seed lại. Script chặn `NODE_ENV=production` trừ khi đặt `SEED_ALLOW_PROD=true`, giữ `Category`/`Unit` toàn cục và dùng mật khẩu chung `Matkhau@123` (đổi bằng `SEED_SAMPLE_PASSWORD`). 17 thực phẩm và 5 tài khoản mẫu có sẵn ảnh online (TheMealDB cho nguyên liệu, pravatar cho avatar) nên mobile hiển thị được ngay, không cần upload.
- **Kiểm thử tự động**: 557 test (Auth + Quên mật khẩu + Tài khoản + Nhóm + Danh mục + Đơn vị + Quản trị người dùng + Nhật ký + Thực phẩm + Tủ lạnh + Đi chợ + Bữa ăn + Công thức + Báo cáo + rate limit + cron/push + seed admin + seed dữ liệu mẫu + hardening), hiện **557/557 pass** — xem [báo cáo kiểm thử](test-report.md).

### Đã làm — mobile (`mobile/`)

- Auth: đăng nhập, đăng ký, xác minh email, quên/đặt lại mật khẩu, đổi mật khẩu (đăng xuất toàn bộ phiên sau khi đổi), refresh token tự động.
- 5 tab: Trang chủ, Đi chợ, Tủ lạnh, Bữa ăn, Cá nhân; kèm Kho thực phẩm, Danh mục & đơn vị, Quản lý nhóm, Công thức (nhiều nguyên liệu + HTML), Báo cáo (7/30/90 ngày) và gợi ý món từ tủ.
- Push notification: xin quyền, đăng ký `ExpoPushToken` với backend, channel `expiry`, bấm thông báo mở tab Tủ lạnh.
- Build/release: EAS project `@funnymoments23/di-cho-tien-loi`, `eas.json` (development/preview/production), hướng dẫn chi tiết tại [mobile/BUILD.md](../mobile/BUILD.md).

### Đã làm — web quản trị (`admin/`)

- Khởi tạo React 18 + Vite + TypeScript + Ant Design 5; giao diện tiếng Việt, responsive cho laptop và màn hình nhỏ.
- Đăng nhập riêng cho quản trị viên: chỉ nhận tài khoản `role = admin`, lưu access/refresh token trong `localStorage`, tự động refresh khi gặp mã `00011`/`00012`, đăng xuất khi token hỏng hoặc tài khoản bị khoá (`00403`).
- **Tổng quan**: số người dùng, danh mục, đơn vị, bản ghi nhật ký; 5 thao tác gần nhất; trạng thái kết nối API.
- **Người dùng** (`/admin/user`): tìm theo tên/email/username, lọc vai trò – trạng thái – xác minh, phân trang; sửa hồ sơ/vai trò/xác minh; khoá – mở khoá; xoá tài khoản. Chặn tự đổi quyền, tự khoá, tự xoá tài khoản đang đăng nhập ở giao diện.
- **Danh mục** (`/admin/category`) và **Đơn vị đo** (`/admin/unit`): thêm, đổi tên, xoá, tìm kiếm; giữ nguyên ràng buộc không xoá khi còn thực phẩm tham chiếu (`00407`/`00408`).
- **Nhật ký hệ thống** (`/admin/logs`): lọc theo hành động, đối tượng, khoảng ngày, `userId`; phân trang, xem người thực hiện và nhóm liên quan.
- Kiểm tra kiểu + build production: `npm run build` trong `admin/` chạy thành công.

### Chưa làm

- Deploy backend lên Render/Railway và cấu hình biến môi trường production (đặc biệt `SMTP_*`).
- Postman collection dùng chung trong repo.

### Chạy server

```bash
cd server
npm install
# tạo server/.env gồm PORT, MONGODB_URI và CLOUDINARY_* (xem .env.example)
npm run seed         # dữ liệu mẫu đầy đủ cho dev/demo (upsert, chạy lại không trùng)
npm run seed:reset   # xóa dữ liệu seed cũ rồi seed lại
npm run seed:admin   # tạo / nâng quyền tài khoản admin theo ADMIN_* trong .env
npm run dev          # http://localhost:5001/it4788/health
```

### Chạy test

```bash
cd server
npm test        # 557 test API Auth + Quên mật khẩu + Tài khoản + Nhóm + Danh mục + Đơn vị + Quản trị người dùng + Nhật ký + Thực phẩm + Tủ lạnh + Đi chợ + Bữa ăn + Công thức + Báo cáo + rate limit + cron/push + seed admin + hardening, dùng MongoDB in-memory, không cần .env
```

### Chạy web quản trị

```bash
cd admin
npm install
# tạo admin/.env: VITE_API_URL=http://localhost:5001/it4788
# (đổi cổng nếu server/.env dùng PORT khác; mặc định là 5001)
npm run dev     # http://localhost:5173
```

Đăng nhập bằng tài khoản đã tạo bởi `npm run seed:admin` trong `server/`. Chi tiết chức năng và cấu trúc xem [admin/README.md](../admin/README.md).

### Deploy lên Render

Repo có sẵn [`render.yaml`](../render.yaml) để deploy bằng Render Blueprint:

1. Push code mới nhất lên GitHub.
2. Render Dashboard → **Blueprints** → **New Blueprint Instance** → chọn repo.
3. Render đọc `render.yaml`, tạo Web Service Docker từ `server/Dockerfile`.
4. Nhập các biến còn thiếu khi Render hỏi: `MONGODB_URI`, `CLOUDINARY_*`, `SMTP_USER`, `SMTP_PASS`, `EXPO_ACCESS_TOKEN`.
5. Sau khi service **Live**, kiểm tra:

```text
https://<ten-service>.onrender.com/it4788/health
```

6. Chạy seed admin trỏ vào MongoDB production:

```bash
cd server
npm run seed:admin
```

7. Đổi `baseUrl` trong Postman thành `https://<ten-service>.onrender.com/it4788`.

Lưu ý: `render.yaml` không chứa secret thật; các biến `sync: false` sẽ được Render hỏi khi tạo Blueprint. Không khai báo `PORT` vì Render tự cấp.

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [01 – Kế hoạch & Kiến trúc](01-KE-HOACH-KIEN-TRUC.md) | Kiến trúc hệ thống, thiết kế database, cấu trúc thư mục, danh sách màn hình, lộ trình 8 tuần, phân công |
| [02 – Rà soát đặc tả API](02-GOP-Y-DAC-TA-API.md) | 17 lỗi phát hiện trong mô tả API của đề và đề xuất sửa đổi (phần tính điểm cộng) |
| [Báo cáo kiểm thử](test-report.md) | 557 test API Auth + Quên mật khẩu + Tài khoản + Nhóm + Danh mục + Đơn vị + Quản trị người dùng + Nhật ký + Thực phẩm + Tủ lạnh + Đi chợ + Bữa ăn + Công thức + Báo cáo + cron/push + seed admin + hardening: ma trận case, kết quả, phát hiện và cách chạy |

## Bắt đầu

Xem mục 10 của [tài liệu 01](docs/01-KE-HOACH-KIEN-TRUC.md).
