const { errorHandler } = require('../src/middlewares/error.middleware');
const RC = require('../src/constants/responseCode');

/** res giả: ghi lại status và body mà errorHandler trả về. */
const createRes = () => {
  const res = { statusCode: null, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
};

/** Lỗi trùng khoá unique của MongoDB (E11000) trên các trường cho trước. */
const duplicateKeyError = (keyPattern) =>
  Object.assign(new Error('E11000 duplicate key error collection'), {
    code: 11000,
    keyPattern,
  });

const handle = (err) => {
  const res = createRes();
  errorHandler(err, {}, res, () => {});
  return res;
};

describe('errorHandler — lỗi trùng khoá unique (E11000)', () => {
  let logSpy;

  beforeEach(() => {
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
  });

  test('trùng email -> 409 / 00032', () => {
    const res = handle(duplicateKeyError({ email: 1 }));

    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe(RC.REGISTER_EMAIL_EXISTS.code);
  });

  test('trùng username -> 409 / 00084', () => {
    const res = handle(duplicateKeyError({ username: 1 }));

    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe(RC.EDIT_USER_USERNAME_EXISTS.code);
  });

  test('trùng khoá ở collection khác không bị báo nhầm là trùng email', () => {
    const res = handle(duplicateKeyError({ groupId: 1, foodId: 1 }));

    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe(RC.DUPLICATE_KEY.code);
    expect(res.body.code).not.toBe(RC.REGISTER_EMAIL_EXISTS.code);
    expect(res.body.message).not.toMatch(/email/i);
    expect(res.body.data).toBeNull();
  });

  test('thiếu keyPattern vẫn trả mã trùng dữ liệu chung, không đoán là email', () => {
    const res = handle(Object.assign(new Error('E11000'), { code: 11000 }));

    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe(RC.DUPLICATE_KEY.code);
  });
});
