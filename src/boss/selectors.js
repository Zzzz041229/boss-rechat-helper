var SEL = {
  // 会话列表根节点（BOSS 改版时优先改这里）
  listRoots: [
    '.user-list',
    '.chat-user-list',
    '.conversation-list',
    '[class*="user-list"]',
    '[class*="userList"]',
    '[class*="conversation-list"]',
    '[class*="chat-user"]',
    '[class*="chatUser"]'
  ],
  // 输入框候选
  inputs: [
    '#chat-input',
    '.chat-input textarea',
    '.chat-editor textarea',
    '.chat-input',
    '.chat-editor [contenteditable="true"]',
    '[contenteditable="true"]',
    'textarea'
  ],
  // 发送按钮候选
  sends: [
    '.btn-send',
    '.send-btn',
    '[class*="send"] button',
    '.chat-operate .btn'
  ],
  sendText: '发送',
  // 需要跳过的按钮文字（不点）
  skipTexts: ['不合适']
};
