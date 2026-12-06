const request = require('supertest');
const mongoose = require('mongoose');
const os = require('os');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../src/utils/email', () => ({
  sendVerificationCode: jest.fn(async () => ({ delivered: false, devCode: null })),
}));

const app = require('../src/app');
const User = require('../src/models/user.models');
const Group = require('../src/models/group.models');
const Category = require('../src/models/category.models');
const Unit = require('../src/models/unit.models');
const Food = require('../src/models/food.models');
const FridgeItem = require('../src/models/fridgeItem.models');
const FridgeEvent = require('../src/models/fridgeEvent.models');
const MealPlan = require('../src/models/mealPlan.models');
const Recipe = require('../src/models/recipe.models');
const ShoppingList = require('../src/models/shoppingList.models');
const Task = require('../src/models/task.models');
const Log = require('../src/models/log.models');

const {
  seedSample,
  resetSampleData,
  SAMPLE_PASSWORD,
  SAMPLE_USER_EMAILS,
  SAMPLE_GROUP_NAMES,
} = require('../scripts/seed-sample-data');

const ALL_MODELS = [
  User,
  Group,
  Category,
  Unit,
  Food,
  FridgeItem,
  FridgeEvent,
  MealPlan,
  Recipe,
  ShoppingList,
  Task,
  Log,
];

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os } });
  await Promise.all(ALL_MODELS.map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await Promise.all(ALL_MODELS.map((model) => model.deleteMany({})));
});

describe('seedSample', () => {
  it('tạo đủ dữ liệu cho toàn bộ collection', async () => {
    const { summary } = await seedSample();

    expect(summary.users).toBe(SAMPLE_USER_EMAILS.length);
    expect(summary.groups).toBe(SAMPLE_GROUP_NAMES.length);
    expect(summary.categories).toBeGreaterThan(0);
    expect(summary.units).toBeGreaterThan(0);
    expect(summary.foods).toBeGreaterThan(0);
    expect(summary.fridgeItems).toBeGreaterThan(0);
    expect(summary.fridgeEvents).toBeGreaterThan(0);
    expect(summary.mealPlans).toBeGreaterThan(0);
    expect(summary.recipes).toBeGreaterThan(0);
    expect(summary.shoppingLists).toBeGreaterThan(0);
    expect(summary.tasks).toBeGreaterThan(0);
    expect(summary.logs).toBeGreaterThan(0);

    const foods = await Food.find();
    expect(foods.length).toBeGreaterThan(0);
    expect(foods.every((food) => /^https?:\/\//.test(food.image ?? ''))).toBe(true);

    const seededUsers = await User.find({ email: { $in: SAMPLE_USER_EMAILS } });
    expect(seededUsers.length).toBe(SAMPLE_USER_EMAILS.length);
    expect(seededUsers.every((user) => /^https?:\/\//.test(user.avatar ?? ''))).toBe(true);
  });

  it('chạy lại không tạo bản ghi trùng', async () => {
    const first = await seedSample();
    const second = await seedSample();

    expect(second.summary).toEqual(first.summary);
  });

  it('tạo tài khoản mẫu đăng nhập được và báo cáo có dữ liệu', async () => {
    await seedSample();

    const login = await request(app)
      .post('/it4788/user/login')
      .send({ email: 'an.nguyen@example.com', password: SAMPLE_PASSWORD });

    expect(login.status).toBe(200);
    const token = login.body.data.accessToken;
    expect(token).toBeTruthy();

    const overview = await request(app)
      .get('/it4788/report/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(overview.status).toBe(200);
    expect(overview.body.data.shopping.items).toBeGreaterThan(0);
    expect(overview.body.data.consumption.items).toBeGreaterThan(0);
    expect(overview.body.data.waste.items).toBeGreaterThan(0);
    expect(overview.body.data.fridge.totalItems).toBeGreaterThan(0);
  });

  it('từ chối chạy trên production khi chưa cho phép', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousAllow = process.env.SEED_ALLOW_PROD;
    process.env.NODE_ENV = 'production';
    delete process.env.SEED_ALLOW_PROD;

    try {
      await expect(seedSample()).rejects.toThrow(/production/);
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
      if (previousAllow === undefined) delete process.env.SEED_ALLOW_PROD;
      else process.env.SEED_ALLOW_PROD = previousAllow;
    }
  });
});

describe('resetSampleData', () => {
  it('chỉ xóa dữ liệu seed, giữ user khác và Category/Unit toàn cục', async () => {
    await seedSample();

    const outsider = await User.create({
      email: 'nguoi.dung.that@example.com',
      password: 'matkhau123',
      name: 'Người dùng thật',
      username: 'nguoidungthat',
      isVerified: true,
    });
    const outsiderGroup = await Group.create({
      name: 'Nhóm thật',
      adminId: outsider._id,
      members: [outsider._id],
    });

    const categoryCount = await Category.countDocuments();
    const unitCount = await Unit.countDocuments();
    const seedGroupIds = await Group.distinct('_id', { name: { $in: SAMPLE_GROUP_NAMES } });

    await resetSampleData();

    expect(await User.countDocuments({ email: { $in: SAMPLE_USER_EMAILS } })).toBe(0);
    expect(await Group.countDocuments({ name: { $in: SAMPLE_GROUP_NAMES } })).toBe(0);
    expect(await Food.countDocuments({ groupId: { $in: seedGroupIds } })).toBe(0);
    expect(await FridgeItem.countDocuments({ groupId: { $in: seedGroupIds } })).toBe(0);
    expect(await FridgeEvent.countDocuments({ groupId: { $in: seedGroupIds } })).toBe(0);
    expect(await MealPlan.countDocuments({ groupId: { $in: seedGroupIds } })).toBe(0);
    expect(await Recipe.countDocuments({ groupId: { $in: seedGroupIds } })).toBe(0);
    expect(await ShoppingList.countDocuments({ groupId: { $in: seedGroupIds } })).toBe(0);
    expect(await Log.countDocuments({ groupId: { $in: seedGroupIds } })).toBe(0);

    expect(await User.findById(outsider._id)).not.toBeNull();
    expect(await Group.findById(outsiderGroup._id)).not.toBeNull();
    expect(await Category.countDocuments()).toBe(categoryCount);
    expect(await Unit.countDocuments()).toBe(unitCount);
  });
});
