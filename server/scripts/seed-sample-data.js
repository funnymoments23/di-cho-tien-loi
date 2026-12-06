// Seed dữ liệu mẫu cho môi trường dev/demo.
//
// Chạy:
//   npm run seed          -> upsert dữ liệu mẫu (chạy lại không tạo trùng)
//   npm run seed:reset    -> xóa dữ liệu seed cũ rồi seed lại
//
// An toàn:
//   - Không chạy trên production trừ khi đặt SEED_ALLOW_PROD=true.
//   - --reset chỉ xóa đúng user/nhóm do script này tạo, không drop database.
//   - Category/Unit là danh mục dùng chung toàn hệ thống nên được giữ lại khi reset.
//
// Có thể đổi mật khẩu chung bằng SEED_SAMPLE_PASSWORD (mặc định Matkhau@123).
if (process.env.NODE_ENV !== 'test') require('dotenv').config();

const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const connectDB = require('../src/config/database');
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

const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS) || 10;
const SAMPLE_PASSWORD = process.env.SEED_SAMPLE_PASSWORD || 'Matkhau@123';
const DAY_MS = 24 * 60 * 60 * 1000;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

// Ngày theo lịch Việt Nam, lưu ở 00:00 UTC để khớp cách API báo cáo/cron đọc
// `expiryDate` và `timestamp` (xem report.service.js, expiryChecker.job.js).
const day = (offset = 0) => {
  const vnNow = new Date(Date.now() + VN_OFFSET_MS);
  const utcMidnight = Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate());
  return new Date(utcMidnight + offset * DAY_MS);
};

const seedObjectId = (key) =>
  new mongoose.Types.ObjectId(
    crypto.createHash('sha1').update(`di-cho-tien-loi:seed:${key}`).digest('hex').slice(0, 24)
  );

// Ảnh nguyên liệu dạng PNG nền trong suốt từ TheMealDB (miễn phí, không cần API key).
const ingredientImage = (name) =>
  `https://www.themealdb.com/images/ingredients/${encodeURIComponent(name)}-Small.png`;

// Ảnh đại diện cố định theo email từ pravatar (cùng email luôn ra cùng ảnh).
const avatarImage = (email) => `https://i.pravatar.cc/150?u=${encodeURIComponent(email)}`;

const CATEGORY_NAMES = [
  'Thịt',
  'Hải sản',
  'Rau củ',
  'Trái cây',
  'Trứng & sữa',
  'Đồ khô',
  'Gia vị',
  'Đồ uống',
];

const UNIT_NAMES = ['kg', 'g', 'lít', 'ml', 'quả', 'bó', 'hộp', 'gói', 'lát'];

const SAMPLE_USERS = [
  {
    key: 'admin',
    email: 'admin.sample@example.com',
    username: 'admin.sample',
    name: 'Quản trị viên mẫu',
    role: 'admin',
    avatar: avatarImage('admin.sample@example.com'),
    group: null,
  },
  {
    key: 'an',
    email: 'an.nguyen@example.com',
    username: 'annguyen',
    name: 'Nguyễn Văn An',
    role: 'user',
    gender: 'male',
    birthday: '1996-03-12',
    avatar:
      'https://res.cloudinary.com/ddilipah/image/upload/v1793692027/di-cho-tien-loi/avatars/z9cli5vns6ao2ymq4raq.jpg',
    avatarPublicId: 'di-cho-tien-loi/avatars/z9cli5vns6ao2ymq4raq',
    group: 'family',
  },
  {
    key: 'binh',
    email: 'binh.tran@example.com',
    username: 'binhtran',
    name: 'Trần Thị Bình',
    role: 'user',
    gender: 'female',
    birthday: '1998-07-25',
    avatar: avatarImage('binh.tran@example.com'),
    group: 'family',
  },
  {
    key: 'chi',
    email: 'chi.le@example.com',
    username: 'chile',
    name: 'Lê Thị Chi',
    role: 'user',
    gender: 'female',
    birthday: '2000-01-15',
    avatar: avatarImage('chi.le@example.com'),
    group: null,
  },
  {
    key: 'dung',
    email: 'dung.pham@example.com',
    username: 'dungpham',
    name: 'Phạm Văn Dũng',
    role: 'user',
    gender: 'male',
    birthday: '1994-11-02',
    avatar: avatarImage('dung.pham@example.com'),
    group: 'second',
  },
];

const GROUP_DEFS = [
  {
    key: 'family',
    name: 'Gia đình An - Bình',
    leader: 'an',
    members: ['an', 'binh'],
  },
  {
    key: 'second',
    name: 'Gia đình Phạm',
    leader: 'dung',
    members: ['dung'],
  },
];

const GROUP_FOODS = {
  family: [
    { name: 'Thịt bò', category: 'Thịt', unit: 'kg', image: ingredientImage('Beef') },
    { name: 'Ức gà', category: 'Thịt', unit: 'kg', image: ingredientImage('Chicken Breast') },
    { name: 'Thịt heo ba chỉ', category: 'Thịt', unit: 'kg', image: ingredientImage('Pork') },
    { name: 'Cá hồi', category: 'Hải sản', unit: 'kg', image: ingredientImage('Salmon') },
    { name: 'Tôm sú', category: 'Hải sản', unit: 'kg', image: ingredientImage('Prawns') },
    { name: 'Cải bó xôi', category: 'Rau củ', unit: 'bó', image: ingredientImage('Spinach') },
    { name: 'Cà rốt', category: 'Rau củ', unit: 'kg', image: ingredientImage('Carrot') },
    { name: 'Cà chua', category: 'Rau củ', unit: 'kg', image: ingredientImage('Tomato') },
    { name: 'Táo', category: 'Trái cây', unit: 'quả', image: ingredientImage('Apple') },
    { name: 'Chuối', category: 'Trái cây', unit: 'bó', image: ingredientImage('Banana') },
    { name: 'Trứng gà', category: 'Trứng & sữa', unit: 'quả', image: ingredientImage('Eggs') },
    { name: 'Sữa tươi', category: 'Trứng & sữa', unit: 'hộp', image: ingredientImage('Milk') },
    { name: 'Gạo', category: 'Đồ khô', unit: 'kg', image: ingredientImage('Rice') },
    { name: 'Nước mắm', category: 'Gia vị', unit: 'lít', image: ingredientImage('Fish Sauce') },
    { name: 'Nước cam', category: 'Đồ uống', unit: 'lít', image: ingredientImage('Orange Juice') },
  ],
  second: [
    { name: 'Thịt gà', category: 'Thịt', unit: 'kg', image: ingredientImage('Chicken') },
    { name: 'Rau muống', category: 'Rau củ', unit: 'bó', image: ingredientImage('Pak Choi') },
  ],
};

const FRIDGE_ITEMS = {
  family: [
    { food: 'Thịt bò', quantity: 0.5, expiryOffset: 10, location: 'ngăn mát', note: 'Mua cuối tuần' },
    { food: 'Ức gà', quantity: 1, expiryOffset: 2, location: 'ngăn mát', note: 'Sắp hết hạn' },
    { food: 'Cá hồi', quantity: 0.3, expiryOffset: -1, location: 'ngăn mát', note: 'Đã hết hạn' },
    { food: 'Tôm sú', quantity: 0.5, expiryOffset: -10, location: 'ngăn đá', note: 'Quên khỏi tủ' },
    { food: 'Cải bó xôi', quantity: 1, expiryOffset: 3, location: 'ngăn mát', note: null },
    { food: 'Trứng gà', quantity: 10, expiryOffset: 14, location: 'cánh tủ', note: null },
  ],
  second: [
    { food: 'Thịt gà', quantity: 1, expiryOffset: 5, location: 'ngăn mát', note: null },
  ],
};

const MEAL_NAMES = ['sáng', 'trưa', 'tối'];
const MEAL_ROTATION = [
  'Thịt bò',
  'Ức gà',
  'Cá hồi',
  'Cải bó xôi',
  'Cà chua',
  'Trứng gà',
  'Gạo',
  'Táo',
];

const RECIPES = [
  {
    name: 'Bò xào rau củ',
    food: 'Thịt bò',
    description: 'Thịt bò xào nhanh với rau củ, phù hợp bữa tối.',
    htmlContent:
      '<h3>Nguyên liệu</h3><ul><li>Thịt bò</li><li>Cà rốt</li><li>Cải bó xôi</li></ul><p>Xào trên lửa lớn trong 5 phút.</p>',
    ingredients: [
      { food: 'Thịt bò', quantity: 0.3 },
      { food: 'Cà rốt', quantity: 0.2 },
      { food: 'Cải bó xôi', quantity: 1 },
    ],
  },
  {
    name: 'Ức gà áp chảo',
    food: 'Ức gà',
    description: 'Ức gà áp chảo mềm, ít dầu mỡ.',
    htmlContent:
      '<h3>Nguyên liệu</h3><ul><li>Ức gà</li><li>Nước mắm</li></ul><p>Ướp 15 phút rồi áp chảo mỗi mặt 4 phút.</p>',
    ingredients: [
      { food: 'Ức gà', quantity: 0.5 },
      { food: 'Nước mắm', quantity: 0.02 },
    ],
  },
  {
    name: 'Cá hồi nướng cà chua',
    food: 'Cá hồi',
    description: 'Cá hồi nướng với cà chua, giàu dinh dưỡng.',
    htmlContent:
      '<h3>Nguyên liệu</h3><ul><li>Cá hồi</li><li>Cà chua</li></ul><p>Nướng 180°C trong 15 phút.</p>',
    ingredients: [
      { food: 'Cá hồi', quantity: 0.4 },
      { food: 'Cà chua', quantity: 0.2 },
    ],
  },
  {
    name: 'Sinh tố chuối sữa',
    food: 'Chuối',
    description: 'Sinh tố chuối sữa nhanh cho bữa sáng.',
    htmlContent:
      '<h3>Nguyên liệu</h3><ul><li>Chuối</li><li>Sữa tươi</li></ul><p>Xay nhuyễn cùng đá trong 1 phút.</p>',
    ingredients: [
      { food: 'Chuối', quantity: 1 },
      { food: 'Sữa tươi', quantity: 1 },
    ],
  },
];

const SHOPPING_LISTS = [
  {
    key: 'last-week',
    name: 'Đi chợ cuối tuần trước',
    dateOffset: -7,
    note: 'Danh sách đã mua xong.',
    tasks: [
      { food: 'Thịt bò', quantity: 0.5, completedOffset: -7 },
      { food: 'Cà rốt', quantity: 0.5, completedOffset: -7 },
      { food: 'Táo', quantity: 6, completedOffset: -6 },
    ],
  },
  {
    key: 'today',
    name: 'Đi chợ hôm nay',
    dateOffset: 0,
    note: 'Mua bổ sung cho bữa tối.',
    tasks: [
      { food: 'Cá hồi', quantity: 0.4, completedOffset: 0 },
      { food: 'Cải bó xôi', quantity: 1, completedOffset: 0 },
      { food: 'Sữa tươi', quantity: 2, completedOffset: null },
      { food: 'Gạo', quantity: 5, completedOffset: null },
    ],
  },
  {
    key: 'weekend',
    name: 'Đi chợ cuối tuần này',
    dateOffset: 3,
    note: 'Chuẩn bị cho bữa ăn gia đình.',
    tasks: [
      { food: 'Tôm sú', quantity: 0.5, completedOffset: null },
      { food: 'Trứng gà', quantity: 10, completedOffset: null },
      { food: 'Chuối', quantity: 1, completedOffset: null },
    ],
  },
];

const EVENT_FOOD_NAMES = [
  'Thịt bò',
  'Ức gà',
  'Cá hồi',
  'Tôm sú',
  'Cải bó xôi',
  'Trứng gà',
  'Táo',
  'Gạo',
];

const LOG_TEMPLATES = [
  { action: 'CREATE', entity: 'food', food: 'Thịt bò', detail: 'Thêm thực phẩm Thịt bò' },
  { action: 'UPDATE', entity: 'fridge', food: 'Ức gà', detail: 'Cập nhật hạn dùng Ức gà' },
  { action: 'CREATE', entity: 'shopping', list: 'today', detail: 'Tạo danh sách Đi chợ hôm nay' },
  { action: 'UPDATE', entity: 'shopping', list: 'today', detail: 'Tick đã mua Cá hồi' },
  { action: 'CREATE', entity: 'meal', food: 'Cải bó xôi', detail: 'Xếp bữa tối' },
  { action: 'CREATE', entity: 'recipe', food: 'Thịt bò', detail: 'Tạo công thức Bò xào rau củ' },
  { action: 'DELETE', entity: 'fridge', food: 'Tôm sú', detail: 'Xóa Tôm sú khỏi tủ lạnh' },
  { action: 'UPDATE', entity: 'group', detail: 'Thêm thành viên vào nhóm' },
  { action: 'CREATE', entity: 'food', food: 'Táo', detail: 'Thêm thực phẩm Táo' },
  { action: 'DELETE', entity: 'shopping', list: 'last-week', detail: 'Xóa danh sách đã mua' },
  { action: 'UPDATE', entity: 'meal', food: 'Gạo', detail: 'Đổi món bữa trưa' },
  { action: 'CREATE', entity: 'recipe', food: 'Cá hồi', detail: 'Tạo công thức Cá hồi nướng' },
];

const SAMPLE_USER_EMAILS = SAMPLE_USERS.map((user) => user.email);
const SAMPLE_GROUP_NAMES = GROUP_DEFS.map((group) => group.name);

const assertSafeEnvironment = () => {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_PROD !== 'true') {
    throw new Error(
      'Từ chối seed dữ liệu mẫu trên production. Đặt SEED_ALLOW_PROD=true nếu thực sự muốn chạy.'
    );
  }
};

const assertUsernameAvailable = async (email, username) => {
  const owner = await User.findOne({ username, email: { $ne: email } }).select('email');
  if (owner) {
    throw new Error(
      `Username "${username}" đã thuộc tài khoản ${owner.email}. Không thể seed tài khoản mẫu.`
    );
  }
};

const buildFridgeEvents = (groupId, foods, actorA, actorB) => {
  const actions = ['consumed', 'expired', 'discarded'];
  const events = [];

  for (let i = 0; i < 24; i += 1) {
    const offset = -(i * 2 + 1);
    const food = foods[EVENT_FOOD_NAMES[i % EVENT_FOOD_NAMES.length]];
    const action = actions[i % actions.length];
    const expiryOffset = action === 'consumed' ? offset + 2 : offset - 2;

    events.push({
      _id: seedObjectId(`fridge-event:${groupId}:${i}`),
      groupId,
      foodId: food.doc._id,
      foodName: food.name,
      categoryName: food.categoryName,
      unitName: food.unitName,
      quantity: Number((0.2 + (i % 5) * 0.2).toFixed(1)),
      expiryDate: day(expiryOffset),
      location: i % 2 === 0 ? 'ngăn mát' : 'ngăn đá',
      action,
      actedBy: i % 2 === 0 ? actorA : actorB,
      createdAt: new Date(day(offset).getTime() + (1 + (i % 9)) * 60 * 60 * 1000),
    });
  }

  return events;
};

const buildLogs = (groupId, group, foods, lists, users) => {
  const userIds = [users.an._id, users.binh._id];
  const logs = [];

  for (let i = 0; i < 15; i += 1) {
    const template = LOG_TEMPLATES[i % LOG_TEMPLATES.length];
    let entityId = null;
    if (template.food) entityId = foods[template.food].doc._id;
    if (template.list) entityId = lists[template.list]._id;
    if (template.entity === 'group') entityId = group._id;

    logs.push({
      _id: seedObjectId(`log:${groupId}:${i}`),
      userId: userIds[i % userIds.length],
      groupId,
      action: template.action,
      entity: template.entity,
      entityId,
      detail: template.detail,
      createdAt: new Date(day(-(i % 20)).getTime() + (2 + (i % 8)) * 60 * 60 * 1000),
    });
  }

  return logs;
};

/**
 * Xóa dữ liệu do seed sample tạo.
 * Chỉ xóa user/nhóm có tên/email cố định của script; giữ Category/Unit toàn cục.
 */
const resetSampleData = async () => {
  const seedUsers = await User.find({ email: { $in: SAMPLE_USER_EMAILS } }).select('_id');
  const seedUserIds = seedUsers.map((user) => user._id);
  // Tìm theo tên hoặc trưởng nhóm là tài khoản seed để vẫn dọn được nhóm đã bị đổi tên.
  const groupFilter = [{ name: { $in: SAMPLE_GROUP_NAMES } }];
  if (seedUserIds.length) groupFilter.push({ adminId: { $in: seedUserIds } });

  const groups = await Group.find({ $or: groupFilter }).select('_id');
  const groupIds = groups.map((group) => group._id);

  if (groupIds.length) {
    const [foods, lists] = await Promise.all([
      Food.find({ groupId: { $in: groupIds } }).select('_id'),
      ShoppingList.find({ groupId: { $in: groupIds } }).select('_id'),
    ]);
    const foodIds = foods.map((food) => food._id);
    const listIds = lists.map((list) => list._id);

    const taskFilters = [];
    if (listIds.length) taskFilters.push({ listId: { $in: listIds } });
    if (foodIds.length) taskFilters.push({ foodId: { $in: foodIds } });
    if (taskFilters.length) await Task.deleteMany({ $or: taskFilters });

    await ShoppingList.deleteMany({ groupId: { $in: groupIds } });
    await MealPlan.deleteMany({ groupId: { $in: groupIds } });
    await Recipe.deleteMany({ groupId: { $in: groupIds } });
    await FridgeItem.deleteMany({ groupId: { $in: groupIds } });
    await Food.deleteMany({ groupId: { $in: groupIds } });
    await FridgeEvent.deleteMany({ groupId: { $in: groupIds } });
    await Log.deleteMany({ groupId: { $in: groupIds } });
    await Group.deleteMany({ _id: { $in: groupIds } });
  }

  // Nếu tài khoản mẫu từng được thêm vào một nhóm thật (không phải nhóm seed),
  // gỡ khỏi members trước khi xóa user để tránh tham chiếu treo.
  if (seedUserIds.length) {
    await Group.updateMany(
      { _id: { $nin: groupIds }, members: { $in: seedUserIds } },
      { $pull: { members: { $in: seedUserIds } } }
    );
  }

  await User.deleteMany({ email: { $in: SAMPLE_USER_EMAILS } });
};

const seedSample = async ({ reset = false } = {}) => {
  assertSafeEnvironment();
  if (reset) await resetSampleData();

  const passwordHash = await bcrypt.hash(SAMPLE_PASSWORD, BCRYPT_ROUNDS);

  // 1) Users
  const users = {};
  for (const def of SAMPLE_USERS) {
    await assertUsernameAvailable(def.email, def.username);

    users[def.key] = await User.findOneAndUpdate(
      { email: def.email },
      {
        $set: {
          email: def.email,
          name: def.name,
          username: def.username,
          password: passwordHash,
          role: def.role,
          isVerified: true,
          isActive: true,
          lockedAt: null,
          language: 'vi',
          timezone: 'Asia/Ho_Chi_Minh',
          gender: def.gender ?? null,
          birthday: def.birthday ? new Date(`${def.birthday}T00:00:00.000Z`) : null,
          avatar: def.avatar ?? null,
          avatarPublicId: def.avatarPublicId ?? null,
          groupId: null,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
    );
  }

  // 2) Category + Unit (danh mục dùng chung, không xóa khi reset)
  const categories = {};
  for (const name of CATEGORY_NAMES) {
    categories[name] = await Category.findOneAndUpdate(
      { name },
      { $set: { name } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  }

  const units = {};
  for (const name of UNIT_NAMES) {
    units[name] = await Unit.findOneAndUpdate(
      { name },
      { $set: { name } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  }

  // 3) Groups
  const groups = {};
  for (const def of GROUP_DEFS) {
    const memberIds = def.members.map((key) => users[key]._id);
    groups[def.key] = await Group.findOneAndUpdate(
      { name: def.name },
      {
        $set: {
          name: def.name,
          adminId: users[def.leader]._id,
          members: memberIds,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  }

  for (const def of GROUP_DEFS) {
    const memberIds = def.members.map((key) => users[key]._id);
    await User.updateMany(
      { _id: { $in: memberIds } },
      { $set: { groupId: groups[def.key]._id } }
    );
  }

  const groupedKeys = new Set(GROUP_DEFS.flatMap((group) => group.members));
  const ungroupedIds = SAMPLE_USERS.filter((user) => !groupedKeys.has(user.key)).map(
    (user) => users[user.key]._id
  );
  if (ungroupedIds.length) {
    await User.updateMany({ _id: { $in: ungroupedIds } }, { $set: { groupId: null } });
  }

  // 4) Foods theo từng nhóm (unique groupId + name)
  const foodsByGroup = {};
  for (const def of GROUP_DEFS) {
    const group = groups[def.key];
    const leader = users[def.leader];
    const map = {};

    for (const foodDef of GROUP_FOODS[def.key]) {
      const category = categories[foodDef.category];
      const unit = units[foodDef.unit];
      if (!category || !unit) {
        throw new Error(`Thiếu danh mục/đơn vị cho "${foodDef.name}"`);
      }

      const food = await Food.findOneAndUpdate(
        { groupId: group._id, name: foodDef.name },
        {
          $set: {
            name: foodDef.name,
            categoryId: category._id,
            unitId: unit._id,
            image: foodDef.image ?? null,
            imagePublicId: null,
            groupId: group._id,
            createdBy: leader._id,
          },
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
      );

      map[foodDef.name] = {
        doc: food,
        name: food.name,
        categoryName: category.name,
        unitName: unit.name,
      };
    }

    foodsByGroup[def.key] = map;
  }

  // 5) FridgeItem
  for (const def of GROUP_DEFS) {
    const group = groups[def.key];
    const foods = foodsByGroup[def.key];

    for (const item of FRIDGE_ITEMS[def.key] ?? []) {
      const food = foods[item.food];
      if (!food) throw new Error(`Không tìm thấy thực phẩm "${item.food}" trong tủ lạnh mẫu`);

      await FridgeItem.findOneAndUpdate(
        { groupId: group._id, foodId: food.doc._id },
        {
          $set: {
            groupId: group._id,
            foodId: food.doc._id,
            quantity: item.quantity,
            expiryDate: day(item.expiryOffset),
            location: item.location ?? null,
            note: item.note ?? null,
            isNotified: false,
          },
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
      );
    }
  }

  // 6) MealPlan: 7 ngày gần đây + ngày mai, có ngày thiếu bữa tối.
  const family = groups.family;
  const familyFoods = foodsByGroup.family;
  for (let offset = -6; offset <= 1; offset += 1) {
    for (let index = 0; index < MEAL_NAMES.length; index += 1) {
      if (offset === 1 && index === 2) continue;

      const name = MEAL_NAMES[index];
      const foodName =
        MEAL_ROTATION[((offset + 6) * MEAL_NAMES.length + index) % MEAL_ROTATION.length];
      const food = familyFoods[foodName];
      const timestamp = day(offset);

      await MealPlan.findOneAndUpdate(
        { groupId: family._id, foodId: food.doc._id, timestamp, name },
        {
          $set: {
            groupId: family._id,
            foodId: food.doc._id,
            timestamp,
            name,
            createdBy: users.an._id,
          },
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
      );
    }
  }

  // 7) Recipe
  for (const recipe of RECIPES) {
    const food = familyFoods[recipe.food];
    if (!food) throw new Error(`Không tìm thấy thực phẩm "${recipe.food}" cho công thức`);

    await Recipe.findOneAndUpdate(
      { groupId: family._id, name: recipe.name },
      {
        $set: {
          foodId: food.doc._id,
          groupId: family._id,
          name: recipe.name,
          description: recipe.description,
          htmlContent: recipe.htmlContent,
          ingredients: recipe.ingredients.map((ingredient) => ({
            foodId: familyFoods[ingredient.food].doc._id,
            quantity: ingredient.quantity,
          })),
          createdBy: users.an._id,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
    );
  }

  // 8) ShoppingList + Task
  const shoppingLists = {};
  for (const list of SHOPPING_LISTS) {
    const shoppingList = await ShoppingList.findOneAndUpdate(
      { groupId: family._id, name: list.name },
      {
        $set: {
          name: list.name,
          groupId: family._id,
          assignedTo: users.binh._id,
          note: list.note ?? null,
          date: day(list.dateOffset),
          createdBy: users.an._id,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
    );
    shoppingLists[list.key] = shoppingList;

    for (const task of list.tasks) {
      const food = familyFoods[task.food];
      if (!food) throw new Error(`Không tìm thấy thực phẩm "${task.food}" cho danh sách đi chợ`);

      const isCompleted = task.completedOffset !== null && task.completedOffset !== undefined;
      const completedAt = isCompleted
        ? task.completedOffset === 0
          ? new Date()
          : new Date(day(task.completedOffset).getTime() + 3 * 60 * 60 * 1000)
        : null;

      await Task.findOneAndUpdate(
        { listId: shoppingList._id, foodId: food.doc._id },
        {
          $set: {
            listId: shoppingList._id,
            foodId: food.doc._id,
            quantity: task.quantity,
            isCompleted,
            completedAt,
          },
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
      );
    }
  }

  // 9) FridgeEvent: dữ liệu cho báo cáo tiêu thụ/lãng phí trong 30-60 ngày.
  // Dùng raw collection + _id cố định để vừa idempotent vừa cập nhật được createdAt
  // (createdAt mặc định immutable trong Mongoose).
  const events = buildFridgeEvents(family._id, familyFoods, users.an._id, users.binh._id);
  for (const event of events) {
    const { _id, ...fields } = event;
    await FridgeEvent.collection.updateOne({ _id }, { $set: fields }, { upsert: true });
  }

  // 10) Log: dữ liệu cho màn nhật ký admin.
  const logs = buildLogs(family._id, family, familyFoods, shoppingLists, users);
  for (const log of logs) {
    const { _id, ...fields } = log;
    await Log.collection.updateOne({ _id }, { $set: fields }, { upsert: true });
  }

  const groupIds = Object.values(groups).map((group) => group._id);
  const listIds = Object.values(shoppingLists).map((list) => list._id);

  const summary = {
    users: await User.countDocuments({ email: { $in: SAMPLE_USER_EMAILS } }),
    groups: await Group.countDocuments({ name: { $in: SAMPLE_GROUP_NAMES } }),
    categories: await Category.countDocuments({ name: { $in: CATEGORY_NAMES } }),
    units: await Unit.countDocuments({ name: { $in: UNIT_NAMES } }),
    foods: await Food.countDocuments({ groupId: { $in: groupIds } }),
    fridgeItems: await FridgeItem.countDocuments({ groupId: { $in: groupIds } }),
    fridgeEvents: await FridgeEvent.countDocuments({ groupId: { $in: groupIds } }),
    mealPlans: await MealPlan.countDocuments({ groupId: { $in: groupIds } }),
    recipes: await Recipe.countDocuments({ groupId: { $in: groupIds } }),
    shoppingLists: await ShoppingList.countDocuments({ groupId: { $in: groupIds } }),
    tasks: await Task.countDocuments({ listId: { $in: listIds } }),
    logs: await Log.countDocuments({ groupId: { $in: groupIds } }),
  };

  return { summary, users, groups };
};

const printResult = ({ summary, groups }, reset) => {
  console.log('\n=== HOÀN TẤT SEED DỮ LIỆU MẪU ===');
  console.log(`Chế độ: ${reset ? 'reset + seed' : 'seed (upsert)'}`);
  console.log(`\nTài khoản (mật khẩu chung: ${SAMPLE_PASSWORD}):`);
  for (const user of SAMPLE_USERS) {
    console.log(`  - ${user.email}  /  ${user.username}  (${user.role})`);
  }
  console.log(`\nNhóm:`);
  for (const def of GROUP_DEFS) {
    console.log(`  - ${def.name}: ${groups[def.key]._id}`);
  }
  console.log('\nSố bản ghi:');
  for (const [key, value] of Object.entries(summary)) {
    console.log(`  - ${key}: ${value}`);
  }
  console.log(
    '\nGhi chú: Category/Unit là danh mục dùng chung nên được giữ lại khi chạy --reset.'
  );
};

const printHelp = () => {
  console.log(`Seed dữ liệu mẫu cho dự án Đi chợ tiện lợi.

Cách dùng:
  npm run seed          Upsert dữ liệu mẫu (chạy lại không tạo trùng)
  npm run seed:reset    Xóa dữ liệu seed cũ rồi seed lại
  node scripts/seed-sample-data.js --reset

Biến môi trường:
  SEED_SAMPLE_PASSWORD   Mật khẩu chung của tài khoản mẫu (mặc định Matkhau@123)
  SEED_ALLOW_PROD=true   Cho phép chạy khi NODE_ENV=production
  BCRYPT_ROUNDS          Số vòng bcrypt (mặc định 10)

Lưu ý:
  - --reset chỉ xóa tài khoản/nhóm do seed tạo, không drop database.
  - Category/Unit dùng chung toàn hệ thống được giữ lại.
`);
};

const run = async () => {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  const reset = args.includes('--reset');
  try {
    assertSafeEnvironment();
    await connectDB();
    console.log(`Database: ${mongoose.connection.name} @ ${mongoose.connection.host}`);
    const result = await seedSample({ reset });
    printResult(result, reset);
  } catch (err) {
    console.error('SEED THẤT BẠI:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
};

if (require.main === module) {
  run();
}

module.exports = {
  seedSample,
  resetSampleData,
  SAMPLE_PASSWORD,
  SAMPLE_USER_EMAILS,
  SAMPLE_GROUP_NAMES,
};
