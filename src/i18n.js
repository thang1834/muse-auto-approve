'use strict';

// Minimal bilingual string table for the extension pages. The interface language
// follows the saved setting; "auto" follows the browser language. Vietnamese is
// used only when it is chosen explicitly or the browser language starts with vi.
const ApproveI18n = (() => {
  const STRINGS = {
    en: {
      appName: 'Auto Approve for Muse',
      statusOn: 'On · {0} approved in total',
      statusOff: 'Paused. Nothing is clicked for you.',
      toggleLabel: 'Turn auto approve on or off',
      modeTrusted: 'Trusted only',
      modeAll: 'Allow everything',
      waitingTitle: 'Waiting for you',
      waitingEmpty: 'Nothing is waiting for a decision.',
      fromChat: 'From {0}',
      unknownChat: 'Unknown chat',
      allowFromNow: 'From now on, allow:',
      scopeSite: 'This site, from any chat',
      scopeSiteChat: 'This site, only from this chat',
      scopeAction: 'This action, from any chat',
      scopeActionChat: 'This action, only from this chat',
      scopeChat: 'Everything from this chat',
      scopeChatWarning: 'That includes actions such as posting or sending messages. Payment and purchase cards still ask you first.',
      scopeOnce: 'Just this once',
      dismiss: 'Dismiss',
      recentTitle: 'Recent activity',
      recentEmpty: 'No activity yet.',
      settings: 'Settings',
      clearLog: 'Clear activity',
      resultAllowed: 'Allowed',
      resultWaiting: 'Waiting',
      resultHandled: 'Handled in Muse',
      kindAlways: 'always',
      kindOnce: 'once',

      optionsTitle: 'Auto Approve settings',
      navGeneral: 'General',
      navSites: 'Trusted sites',
      navActions: 'Trusted actions',
      navChats: 'Trusted chats',
      navActivity: 'Activity',
      navBackup: 'Backup',
      navAbout: 'About',
      generalTitle: 'General',
      generalIntro: 'Choose when the extension may click Allow on a muse.ai approval card for you.',
      enabledLabel: 'Auto approve',
      enabledDesc: 'Turn this off to pause. No approval card is clicked while it is off.',
      modeLabel: 'What to allow',
      modeTrustedDesc: 'New sites, actions, and chats ask you first. Answer once in the popup and the choice is remembered.',
      modeAllDesc: 'Every website request is allowed without asking. Actions such as posting still ask, unless you also turn on the option below.',
      preferAlwaysLabel: 'Prefer “Always allow”',
      preferAlwaysDesc: 'When a card offers it for a single site, pick it so Muse remembers that site and stops asking.',
      includeActionsLabel: 'Include actions in “Allow everything”',
      includeActionsDesc: 'Warning: this also approves actions such as posting or sending messages, which cannot be taken back. Payment and purchase cards are still never approved automatically.',
      openBackgroundLabel: 'Open requests from other chats',
      openBackgroundDesc: 'Requests from other chats or scheduled tasks first appear as a review banner. The extension opens them so they can be decided.',
      languageLabel: 'Interface language',
      languageAuto: 'Browser default',
      languageEn: 'English',
      languageVi: 'Tiếng Việt',

      sitesTitle: 'Trusted sites',
      sitesIntro: 'When Muse asks to open one of these sites, the card is allowed. A site can be limited to certain chats by listing chat names.',
      addSite: 'Add site',
      hostPlaceholder: 'Paste a URL or type a site, like x.com',
      includeSubdomains: 'Include subdomains',
      chatsFieldLabel: 'Only from these chats (comma separated, empty means any chat)',
      chatsPlaceholder: 'Chat name, another chat',
      add: 'Add',
      invalidHost: 'That does not look like a site. Try something like x.com.',
      sitesEmpty: 'No trusted sites yet.',
      deleteRule: 'Delete',
      ruleEnabled: 'Enabled',

      actionsTitle: 'Trusted actions',
      actionsIntro: 'These actions, such as posting or sending a message, are approved when their card appears. Actions are added from the popup when a card is waiting; here you can limit, pause, or delete them.',
      actionsEmpty: 'No trusted actions yet.',
      policyLabel: 'Permission type',
      siteLabel: 'Site',

      chatsTitle: 'Trusted chats',
      chatsIntro: 'Everything these chats ask for is allowed. This is mainly meant for scheduled tasks you are sure about.',
      chatWarning: 'Warning: a trusted chat can open new sites and perform actions such as posting without asking. Payment and purchase cards still ask you first. Only add chats you are sure about.',
      addChat: 'Add chat',
      chatNamePlaceholder: 'Chat name, exactly as it appears in Muse',
      quickAdd: 'Add from your Muse chats:',
      chatsEmpty: 'No trusted chats yet.',

      activityTitle: 'Activity',
      activityIntro: 'The most recent approval cards, stored only on this computer.',
      colTime: 'Time',
      colItem: 'Site or action',
      colChat: 'Chat',
      colResult: 'Result',
      logEmpty: 'Nothing here yet.',

      backupTitle: 'Backup',
      backupIntro: 'Settings and trusted lists sync between Chrome browsers signed in to the same Google account. Export a file to move them to a browser that is not signed in, such as one on a server.',
      exportSettings: 'Export settings',
      importSettings: 'Import settings',
      importConfirm: 'Importing replaces your current settings and trusted lists. Continue?',
      importDone: 'Settings imported.',
      importFailed: 'That file could not be read as settings.',

      aboutTitle: 'About',
      aboutText: 'Unofficial tool. It is not affiliated with Meta or muse.ai. A muse.ai tab must stay open for approvals to be clicked, and auto approving skips the human check, so keep your trusted lists narrow.',
      privacyText: 'Privacy: the extension has no server and sends nothing anywhere. Settings and trusted lists are stored with Chrome sync storage; the activity log stays on this computer.',
      sourceCode: 'Source code on GitHub',

      welcomeTitle: 'Welcome to Auto Approve for Muse',
      welcomeIntro: 'When Muse wants to open a website or perform an action, it shows an approval card and waits for you to click Allow. This extension can click it for you, within limits you choose.',
      welcomeQuestion: 'How should it work?',
      recommended: 'Recommended',
      welcomeTrustedDesc: 'The first time a new site, action, or chat appears, it asks you. Answer once in the popup and matching cards are allowed automatically after that.',
      welcomeAllDesc: 'Every website Muse asks for is allowed. Actions such as posting still ask you first, and payment or purchase cards are never approved automatically.',
      start: 'Get started',
      welcomeNote: 'You can change this at any time from the toolbar icon. Keep a muse.ai tab open for the extension to work. Unofficial tool, not affiliated with Meta or muse.ai.',
    },
    vi: {
      appName: 'Auto Approve for Muse',
      statusOn: 'Đang bật · đã duyệt tổng cộng {0}',
      statusOff: 'Đã tạm dừng. Không thẻ nào được bấm thay bạn.',
      toggleLabel: 'Bật hoặc tắt tự động duyệt',
      modeTrusted: 'Chỉ mục tin cậy',
      modeAll: 'Cho phép mọi thứ',
      waitingTitle: 'Đang chờ bạn',
      waitingEmpty: 'Không có gì đang chờ quyết định.',
      fromChat: 'Từ {0}',
      unknownChat: 'Chat không rõ',
      allowFromNow: 'Từ nay, cho phép:',
      scopeSite: 'Site này, từ mọi chat',
      scopeSiteChat: 'Site này, chỉ từ chat này',
      scopeAction: 'Hành động này, từ mọi chat',
      scopeActionChat: 'Hành động này, chỉ từ chat này',
      scopeChat: 'Mọi thứ từ chat này',
      scopeChatWarning: 'Bao gồm cả hành động như đăng bài hoặc gửi tin nhắn. Thẻ thanh toán và mua hàng vẫn hỏi bạn trước.',
      scopeOnce: 'Chỉ lần này',
      dismiss: 'Bỏ qua',
      recentTitle: 'Hoạt động gần đây',
      recentEmpty: 'Chưa có hoạt động nào.',
      settings: 'Cài đặt',
      clearLog: 'Xóa hoạt động',
      resultAllowed: 'Đã cho phép',
      resultWaiting: 'Đang chờ',
      resultHandled: 'Đã xử lý trong Muse',
      kindAlways: 'luôn cho phép',
      kindOnce: 'một lần',

      optionsTitle: 'Cài đặt Auto Approve',
      navGeneral: 'Chung',
      navSites: 'Site tin cậy',
      navActions: 'Hành động tin cậy',
      navChats: 'Chat tin cậy',
      navActivity: 'Hoạt động',
      navBackup: 'Sao lưu',
      navAbout: 'Giới thiệu',
      generalTitle: 'Chung',
      generalIntro: 'Chọn khi nào tiện ích được bấm Cho phép trên thẻ phê duyệt của muse.ai thay bạn.',
      enabledLabel: 'Tự động duyệt',
      enabledDesc: 'Tắt để tạm dừng. Khi tắt, không thẻ phê duyệt nào được bấm.',
      modeLabel: 'Cho phép những gì',
      modeTrustedDesc: 'Site, hành động và chat mới sẽ hỏi bạn trước. Trả lời một lần trong popup và lựa chọn được ghi nhớ.',
      modeAllDesc: 'Mọi yêu cầu mở website đều được cho phép mà không hỏi. Hành động như đăng bài vẫn hỏi, trừ khi bạn bật thêm tùy chọn bên dưới.',
      preferAlwaysLabel: 'Ưu tiên “Luôn cho phép”',
      preferAlwaysDesc: 'Khi thẻ có lựa chọn này cho một site, hãy chọn nó để Muse ghi nhớ site và không hỏi lại.',
      includeActionsLabel: 'Gồm cả hành động trong “Cho phép mọi thứ”',
      includeActionsDesc: 'Cảnh báo: tùy chọn này cũng duyệt các hành động như đăng bài hoặc gửi tin nhắn, những việc không rút lại được. Thẻ thanh toán và mua hàng vẫn không bao giờ được tự động duyệt.',
      openBackgroundLabel: 'Mở yêu cầu từ các chat khác',
      openBackgroundDesc: 'Yêu cầu từ chat khác hoặc tác vụ theo lịch ban đầu chỉ hiện banner xem lại. Tiện ích mở chúng ra để có thể quyết định.',
      languageLabel: 'Ngôn ngữ giao diện',
      languageAuto: 'Mặc định của trình duyệt',
      languageEn: 'English',
      languageVi: 'Tiếng Việt',

      sitesTitle: 'Site tin cậy',
      sitesIntro: 'Khi Muse yêu cầu mở một trong các site này, thẻ sẽ được cho phép. Có thể giới hạn một site theo chat nhất định bằng cách liệt kê tên chat.',
      addSite: 'Thêm site',
      hostPlaceholder: 'Dán URL hoặc gõ một site, ví dụ x.com',
      includeSubdomains: 'Gồm cả tên miền con',
      chatsFieldLabel: 'Chỉ từ các chat này (cách nhau bằng dấu phẩy, để trống nghĩa là mọi chat)',
      chatsPlaceholder: 'Tên chat, một chat khác',
      add: 'Thêm',
      invalidHost: 'Trông không giống một site. Thử dạng như x.com.',
      sitesEmpty: 'Chưa có site tin cậy nào.',
      deleteRule: 'Xóa',
      ruleEnabled: 'Bật',

      actionsTitle: 'Hành động tin cậy',
      actionsIntro: 'Các hành động này, như đăng bài hoặc gửi tin nhắn, được duyệt khi thẻ của chúng xuất hiện. Hành động được thêm từ popup khi có thẻ đang chờ; tại đây bạn có thể giới hạn, tạm dừng hoặc xóa chúng.',
      actionsEmpty: 'Chưa có hành động tin cậy nào.',
      policyLabel: 'Loại quyền',
      siteLabel: 'Site',

      chatsTitle: 'Chat tin cậy',
      chatsIntro: 'Mọi yêu cầu của các chat này đều được cho phép. Mục này chủ yếu dành cho tác vụ theo lịch mà bạn chắc chắn.',
      chatWarning: 'Cảnh báo: chat tin cậy có thể mở site mới và thực hiện hành động như đăng bài mà không hỏi. Thẻ thanh toán và mua hàng vẫn hỏi bạn trước. Chỉ thêm những chat bạn chắc chắn.',
      addChat: 'Thêm chat',
      chatNamePlaceholder: 'Tên chat, đúng như hiển thị trong Muse',
      quickAdd: 'Thêm từ các chat Muse của bạn:',
      chatsEmpty: 'Chưa có chat tin cậy nào.',

      activityTitle: 'Hoạt động',
      activityIntro: 'Các thẻ phê duyệt gần nhất, chỉ lưu trên máy này.',
      colTime: 'Thời gian',
      colItem: 'Site hoặc hành động',
      colChat: 'Chat',
      colResult: 'Kết quả',
      logEmpty: 'Chưa có gì ở đây.',

      backupTitle: 'Sao lưu',
      backupIntro: 'Cài đặt và danh sách tin cậy được đồng bộ giữa các trình duyệt Chrome đăng nhập cùng tài khoản Google. Xuất một file để chuyển chúng sang trình duyệt chưa đăng nhập, như trình duyệt trên máy chủ.',
      exportSettings: 'Xuất cài đặt',
      importSettings: 'Nhập cài đặt',
      importConfirm: 'Nhập sẽ thay thế cài đặt và danh sách tin cậy hiện tại của bạn. Tiếp tục?',
      importDone: 'Đã nhập cài đặt.',
      importFailed: 'Không đọc được file đó như một file cài đặt.',

      aboutTitle: 'Giới thiệu',
      aboutText: 'Công cụ không chính thức, không liên quan Meta hay muse.ai. Tab muse.ai phải mở thì thẻ mới được bấm, và tự động duyệt là bỏ qua bước kiểm tra của con người, vì vậy hãy giữ danh sách tin cậy thật hẹp.',
      privacyText: 'Quyền riêng tư: tiện ích không có máy chủ và không gửi dữ liệu đi đâu. Cài đặt và danh sách tin cậy lưu bằng bộ nhớ đồng bộ của Chrome; log hoạt động ở lại trên máy này.',
      sourceCode: 'Mã nguồn trên GitHub',

      welcomeTitle: 'Chào mừng đến với Auto Approve for Muse',
      welcomeIntro: 'Khi Muse muốn mở một website hoặc thực hiện một hành động, nó hiện thẻ phê duyệt và chờ bạn bấm Cho phép. Tiện ích này có thể bấm thay bạn, trong giới hạn bạn chọn.',
      welcomeQuestion: 'Nó nên hoạt động thế nào?',
      recommended: 'Khuyên dùng',
      welcomeTrustedDesc: 'Lần đầu một site, hành động hoặc chat mới xuất hiện, nó hỏi bạn. Trả lời một lần trong popup và các thẻ khớp sau đó tự động được cho phép.',
      welcomeAllDesc: 'Mọi website Muse yêu cầu đều được cho phép. Hành động như đăng bài vẫn hỏi bạn trước, và thẻ thanh toán hoặc mua hàng không bao giờ được tự động duyệt.',
      start: 'Bắt đầu',
      welcomeNote: 'Bạn có thể thay đổi bất cứ lúc nào từ biểu tượng trên thanh công cụ. Hãy giữ một tab muse.ai mở để tiện ích hoạt động. Công cụ không chính thức, không liên quan Meta hay muse.ai.',
    },
  };

  let language = 'en';

  function pickLanguage(saved) {
    if (saved === 'vi' || saved === 'en') return saved;
    const browserLanguage = (navigator.language || '').toLowerCase();
    return browserLanguage.startsWith('vi') ? 'vi' : 'en';
  }

  async function load() {
    let saved = 'auto';
    try {
      const stored = await chrome.storage.sync.get({ language: 'auto' });
      saved = stored.language || 'auto';
    } catch (error) {
      saved = 'auto';
    }
    language = pickLanguage(saved);
    document.documentElement.lang = language;
    apply(document);
    return language;
  }

  function t(key, ...args) {
    let text = STRINGS[language][key] || STRINGS.en[key] || key;
    args.forEach((value, index) => {
      text = text.split('{' + index + '}').join(String(value));
    });
    return text;
  }

  function apply(root) {
    root.querySelectorAll('[data-i18n]').forEach((element) => {
      element.textContent = t(element.dataset.i18n);
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      element.placeholder = t(element.dataset.i18nPlaceholder);
    });
    root.querySelectorAll('[data-i18n-title]').forEach((element) => {
      element.title = t(element.dataset.i18nTitle);
    });
    root.querySelectorAll('[data-i18n-aria-label]').forEach((element) => {
      element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
    });
  }

  return {
    load,
    t,
    apply,
    get language() {
      return language;
    },
  };
})();
