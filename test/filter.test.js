const test = require('node:test');
const assert = require('node:assert');
const f = require('../src/rules/filter.js');

function row(over) {
  return Object.assign({
    name: '孙玉泉',
    job: '站点直招送餐员+就近安排',
    preview: '[送达] 急聘短期工送餐员 单价高 提供车电住日结 周结薪资！！',
    time: '昨天'
  }, over || {});
}

test('时间分类：今天 / 昨天 / 更早', () => {
  assert.equal(f.isToday('刚刚'), true);
  assert.equal(f.isToday('22:36'), true);
  assert.equal(f.isToday('昨天'), false);

  assert.equal(f.isYesterday('昨天'), true);
  assert.equal(f.isYesterday('昨天 22:36'), true);
  assert.equal(f.isYesterday('22:36'), false);

  assert.equal(f.isBeforeYesterday('前天'), true);
  assert.equal(f.isBeforeYesterday('周一'), true);
  assert.equal(f.isBeforeYesterday('03-12'), true);
  assert.equal(f.isBeforeYesterday('2025-03-12'), true);
  assert.equal(f.isBeforeYesterday('昨天'), false);
});

test('时间范围过滤', () => {
  assert.equal(f.inScope('昨天', 'yesterday'), true);
  assert.equal(f.inScope('22:36', 'yesterday'), false);
  assert.equal(f.inScope('', 'yesterday'), false);

  assert.equal(f.inScope('昨天', 'yesterdayAndBefore'), true);
  assert.equal(f.inScope('前天', 'yesterdayAndBefore'), true);
  assert.equal(f.inScope('22:36', 'yesterdayAndBefore'), false);

  assert.equal(f.inScope('22:36', 'all'), true);
  assert.equal(f.inScope('', 'all'), true);
});

test('关键词拆分支持中英文标点', () => {
  assert.deepEqual(f.splitKeywords('送餐员,骑手'), ['送餐员', '骑手']);
  assert.deepEqual(f.splitKeywords('送餐员，骑手、站长'), ['送餐员', '骑手', '站长']);
  assert.deepEqual(f.splitKeywords(''), []);
  assert.deepEqual(f.splitKeywords(null), []);
});

test('只看消息预览：关键词比原文短，包含即命中', () => {
  const cfg = { timeScope: 'yesterday', previewInclude: '急聘' };
  assert.equal(f.matchRow(row(), cfg).ok, true);
  assert.equal(f.matchRow(row({ preview: '您的简历已查看' }), cfg).ok, false);
  assert.equal(f.matchRow(row({ preview: '您的简历已查看' }), cfg).reason, '消息未命中');
});

test('只看消息预览：忽略空格差异', () => {
  const cfg = { timeScope: 'yesterday', previewInclude: '单价高提供车' };
  assert.equal(f.matchRow(row(), cfg).ok, true);
  const cfg2 = { timeScope: 'yesterday', previewInclude: '急聘 短期工' };
  assert.equal(f.matchRow(row(), cfg2).ok, true);
});

test('只看消息预览：职位名不参与筛选', () => {
  const cfg = { timeScope: 'yesterday', previewInclude: '急聘', jobInclude: '不存在的职位' };
  assert.equal(f.matchRow(row({ job: '分拣员' }), cfg).ok, true);
});

test('忽略标点与气泡标签', () => {
  const r = { name: '郭先生', preview: '[送达] 新人奖励加冬补即将上线！！！站点直招，就近分配。', time: '昨天' };
  assert.equal(f.stripTags('[送达] 新人奖励'), '新人奖励');
  assert.equal(f.matchRow(r, { timeScope: 'yesterday', previewInclude: '新人奖励' }).ok, true);
  assert.equal(f.matchRow(r, { timeScope: 'yesterday', previewInclude: '站点直招就近分配' }).ok, true);
  assert.equal(f.matchRow(r, { timeScope: 'yesterday', previewInclude: '新人奖励，加冬补' }).ok, true);
  assert.equal(f.matchRow(r, { timeScope: 'yesterday', previewInclude: '周结薪资' }).ok, false);
});

test('排除词命中则跳过', () => {
  const cfg = { timeScope: 'yesterday', previewExclude: '不合适' };
  assert.equal(f.matchRow(row({ preview: '您与该职位不合适' }), cfg).ok, false);
  assert.equal(f.matchRow(row({ preview: '您与该职位不合适' }), cfg).reason, '消息命中排除词');
  assert.equal(f.matchRow(row(), cfg).ok, true);
});

test('未填关键词＝该字段不限制', () => {
  const cfg = { timeScope: 'yesterday' };
  assert.equal(f.matchRow(row(), cfg).ok, true);
  assert.equal(f.matchRow(row({ preview: '' }), cfg).ok, true);
});

test('复聊内容解析与轮换', () => {
  const msgs = f.parseMessages('在的，方便聊一下吗？\n\n这边岗位还缺人\n  第三条  ');
  assert.deepEqual(msgs, ['在的，方便聊一下吗？', '这边岗位还缺人', '第三条']);
  assert.equal(f.pickMessage(msgs, 0, true), '在的，方便聊一下吗？');
  assert.equal(f.pickMessage(msgs, 3, true), '在的，方便聊一下吗？');
  assert.equal(f.pickMessage(msgs, 2, false), '在的，方便聊一下吗？');
  assert.equal(f.pickMessage([], 0, true), '');
});
