const AppError = require('../utils/AppError');
const RC = require('../constants/responseCode');

const fromRC = (rc) => new AppError(rc.message, rc.status, rc.code);

//404: route không hợp lê
const notFound = (req, res, next)=> {
    next(new AppError(`Không tìm thấy đường dẫn: ${req.originalUrl}`, 404, '00404'));
};
//Xử lí lỗi tập trung
const errorHandler = (err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        err = fromRC(RC.INVALID_JSON);
    }

    // Trùng khoá unique của MongoDB (thường do 2 request đăng ký cùng lúc).
    // err.code ở đây là mã lỗi số của Mongo, không phải mã response dạng chuỗi.
    if (err.code === 11000) {
        // Chỉ email / username mới có mã riêng. Trùng khoá ở collection khác
        // (thực phẩm, tủ lạnh, mục đi chợ...) trả mã chung thay vì báo nhầm "trùng email".
        const fields = Object.keys(err.keyPattern || err.keyValue || {});
        if (fields.includes('username')) err = fromRC(RC.EDIT_USER_USERNAME_EXISTS);
        else if (fields.includes('email')) err = fromRC(RC.REGISTER_EMAIL_EXISTS);
        else err = fromRC(RC.DUPLICATE_KEY);
    }

    // :id truyền vào không phải ObjectId hợp lệ.
    if (err.name === 'CastError') {
        err = fromRC(RC.ID_INVALID_OBJECT_ID);
    }

    const isKnown = err.isOperational === true;
    if (!isKnown) console.log(err);

    res.status(isKnown ? err.statusCode : 500).json({
    code: isKnown ? err.code : '00500',
    message: isKnown ? err.message : 'Lỗi máy chủ.',
    data: null,
  });
};

module.exports={notFound, errorHandler}