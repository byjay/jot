const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'App.tsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Remove showAdminChatLogs state definition
content = content.replace(
  /\s*\/\/ Admin Chat Logs Modal\s*const \[showAdminChatLogs,\s*setShowAdminChatLogs\]\s*=\s*useState\(false\);/g,
  ''
);

// 2. Fix the broken logActivity & popstate useEffect block
const brokenBlockRegex = /\/\/ Logging Helper[\s\S]*?\/\/ Sync Log with Tab Change[\s\S]*?return\s*\(\)\s*=>\s*window\.removeEventListener\('popstate',\s*handlePopState\);[\s\S]*?\}\s*,\s*\[[\s\S]*?showAdminChatLogs[\s\S]*?\]\s*\);/;

const replacementBlock = `// Logging Helper
  const logActivity = async (action: string, metadata?: any, userOverride?: string) => {
    try {
      await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: userOverride || loginName || 'Guest',
          action,
          metadata: { ...metadata, tab: activeTab, timestamp: new Date().toISOString() }
        })
      });
    } catch (e) {
      console.error("Logging failed:", e);
    }
  };

  // Sync Log with Tab Change
  useEffect(() => {
    if (isLoggedIn) {
      logActivity('TAB_CHANGE', { to: activeTab });
    }
  }, [activeTab, isLoggedIn]);

  const [showSettlement, setShowSettlement] = useState(false);
  const [showUsage, setShowUsage] = useState(false);

  // Back Button Handling State
  const [showExitToast, setShowExitToast] = useState(false);
  const lastBackPress = useRef(0);

  // Back Button Logic
  useEffect(() => {
    // Push initial state to trap back button
    window.history.pushState(null, '', window.location.href);

    const handlePopState = (e: PopStateEvent) => {
      // Priority 1: Close Modals
      if (showChat) { setShowChat(false); window.history.pushState(null, '', window.location.href); return; }
      if (showNotification) { setShowNotification(false); window.history.pushState(null, '', window.location.href); return; }
      if (showClaimModal) { setShowClaimModal(false); window.history.pushState(null, '', window.location.href); return; }
      if (showAdminAuth) { setShowAdminAuth(false); window.history.pushState(null, '', window.location.href); return; }
      if (showYearDropdown) { setShowYearDropdown(false); window.history.pushState(null, '', window.location.href); return; }

      // HomeGrid Modals
      if (showCalendar) { setShowCalendar(false); window.history.pushState(null, '', window.location.href); return; }
      if (showSettlement) { setShowSettlement(false); window.history.pushState(null, '', window.location.href); return; }

      // Priority 2: Navigation to Home
      if (activeTab !== 'home') {
        setActiveTab('home');
        window.history.pushState(null, '', window.location.href);
        return;
      }

      // Priority 3: Exit App (Double Press)
      const now = Date.now();
      if (now - lastBackPress.current < 2000) {
        // Allow exit (browser back)
      } else {
        lastBackPress.current = now;
        setShowExitToast(true);
        setTimeout(() => setShowExitToast(false), 2000);
        window.history.pushState(null, '', window.location.href);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    showChat, showNotification, showClaimModal, showAdminAuth, showYearDropdown,
    showCalendar, showSettlement, activeTab
  ]);`;

if (brokenBlockRegex.test(content)) {
  content = content.replace(brokenBlockRegex, replacementBlock);
  console.log('Successfully replaced popstate broken block.');
} else {
  console.log('Warning: brokenBlockRegex did not match.');
}

// 3. Fix openAdminLogs function to redirect to integrated logs view
const openAdminLogsRegex = /const\s*openAdminLogs\s*=\s*async\s*\(\)\s*=>\s*\{([\s\S]*?)\} \};/g;
const openAdminLogsRegexAlternative = /const\s*openAdminLogs\s*=\s*async\s*\(\)\s*=>\s*\{([\s\S]*?)setShowAdminChatLogs\(true\);([\s\S]*?)\};/g;

if (openAdminLogsRegexAlternative.test(content)) {
  content = content.replace(openAdminLogsRegexAlternative, (match, p1, p2) => {
    return `const openAdminLogs = async () => {${p1}openAdminPanel('logs');${p2}};`;
  });
  console.log('Successfully updated openAdminLogs function.');
} else {
  console.log('Warning: openAdminLogsRegex did not match.');
}

// 4. Remove AdminChatLogs modal rendering from JSX
const modalRenderRegex = /\{\s*showAdminChatLogs\s*&&\s*\(\s*<AdminChatLogs[\s\S]*?\/>\s*\)\s*\}/g;
if (modalRenderRegex.test(content)) {
  content = content.replace(modalRenderRegex, '');
  console.log('Successfully removed AdminChatLogs JSX rendering.');
} else {
  console.log('Warning: modalRenderRegex did not match.');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('App.tsx modifications complete.');
