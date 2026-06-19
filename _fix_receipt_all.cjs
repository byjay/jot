const fs = require('fs');

// ========== 1. Add DELETE handler to receipts API ==========
let api = fs.readFileSync('E:\\code-project\\jot\\functions\\api\\receipts.ts', 'utf8');
api = api.replace(/\r\n/g, '\n');

// Add DELETE handler at end of file (before final newline)
const deleteHandler = `

// DELETE: 영수증 삭제 (올린사람 또는 관리자)
export const onRequestDelete = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureReceiptsTable(env);

    const url = new URL(request.url);
    const id = Number(url.searchParams.get('id'));
    const requestUser = url.searchParams.get('user') || '';

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('영수증 ID가 올바르지 않습니다.', 400);
    }

    // Check if receipt exists
    const existing = await env.DB.prepare(
      'SELECT user FROM receipts WHERE id = ?'
    ).bind(id).first() as any;

    if (!existing) {
      return errorResponse('영수증을 찾을 수 없습니다.', 404);
    }

    // Allow: admin OR the original uploader
    const isAdminUser = await verifyAdmin(request, env);
    const isOwner = existing.user === requestUser;

    if (!isAdminUser && !isOwner) {
      return unauthorizedResponse();
    }

    await env.DB.prepare('DELETE FROM receipts WHERE id = ?').bind(id).run();
    return successResponse({ deleted: true, id });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};
`;

api = api.trimEnd() + '\n' + deleteHandler;
fs.writeFileSync('E:\\code-project\\jot\\functions\\api\\receipts.ts', api, 'utf8');
console.log('receipts.ts: DELETE handler added');

// ========== 2. Fix PUT to allow owner edit (not just admin) ==========
api = fs.readFileSync('E:\\code-project\\jot\\functions\\api\\receipts.ts', 'utf8');

// In onRequestPut, change auth check to allow owner OR admin
const oldAuth = `if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const body = await request.json() as any;`;

const newAuth = `const body = await request.json() as any;

    // Allow admin OR original uploader
    const isAdminUser = await verifyAdmin(request, env);
    const requestUser = String(body.user || '').trim();
    if (!isAdminUser) {
      // Check if the requester is the owner
      const existing = await env.DB.prepare('SELECT user FROM receipts WHERE id = ?').bind(Number(body.id)).first() as any;
      if (!existing || existing.user !== requestUser) {
        return unauthorizedResponse();
      }
    }`;

if (api.includes(oldAuth)) {
  api = api.replace(oldAuth, newAuth);
  console.log('receipts.ts: PUT auth updated for owner access');
} else {
  console.log('WARN: PUT auth pattern not found');
}
fs.writeFileSync('E:\\code-project\\jot\\functions\\api\\receipts.ts', api, 'utf8');

// ========== 3. Fix Community.tsx: add delete button + allow owner edit ==========
let comm = fs.readFileSync('E:\\code-project\\jot\\components\\Community.tsx', 'utf8');
comm = comm.replace(/\r\n/g, '\n');

// 3a. Change edit permission: isAdmin → isAdmin || owner
comm = comm.replace(
  'if (!selectedReceipt || !editingReceipt || !isAdmin) {',
  'if (!selectedReceipt || !editingReceipt || (!isAdmin && selectedReceipt.user !== currentUser)) {'
);

// 3b. Change edit button visibility check if there is one
// Find the edit button section - handleStartEditReceipt trigger
// Let me check if there's an isAdmin check for showing edit button

// 3c. Add handleDeleteReceipt function before return statement
const deleteFunc = `const canEditReceipt = (receipt: Receipt) => isAdmin || receipt.user === currentUser;

  const handleDeleteReceipt = async () => {
    if (!selectedReceipt) return;
    if (!confirm(getReceiptTitle(selectedReceipt) + ' 영수증을 삭제하시겠습니까?')) return;
    try {
      let headers: Record<string, string> = {};
      if (isAdmin) {
        const pw = await getVerifiedAdminPassword({ forcePrompt: true, promptMessage: '삭제하려면 관리자 비밀번호를 입력하세요.' });
        if (!pw) return;
        headers['Authorization'] = pw;
      }
      const res = await fetch('/api/receipts?id=' + selectedReceipt.id + '&user=' + encodeURIComponent(currentUser), {
        method: 'DELETE', headers
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || '삭제 실패');
      }
      await refreshReceipts();
      setSelectedReceipt(null);
      alert('영수증이 삭제되었습니다.');
    } catch (e: any) {
      alert(e.message || '삭제 실패');
    }
  };

  `;

comm = comm.replace('return (\n', deleteFunc + 'return (\n');

// 3d. In the receipt detail modal, update edit button to show for owner too
// And add delete button next to edit
// Find the edit button in the detail view
const editBtnSearch = 'handleStartEditReceipt';
const editBtnLines = [];
const lines = comm.split('\n');
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('handleStartEditReceipt') && lines[i].includes('onClick')) {
    editBtnLines.push(i);
  }
}
console.log('Edit button lines:', editBtnLines);

// Replace isAdmin checks in receipt detail for edit access
comm = comm.replace(
  /\{isAdmin && !isEditingReceipt && \(\s*<button\s*onClick=\{handleStartEditReceipt\}/,
  '{canEditReceipt(selectedReceipt) && !isEditingReceipt && (\n                      <button onClick={handleStartEditReceipt}'
);

// Also handle save button auth - for owner, skip admin password
comm = comm.replace(
  `const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '영수증 내용을 수정하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) {
      return;
    }`,
  `let verifiedPassword = '';
    if (isAdmin) {
      const pw = await getVerifiedAdminPassword({
        forcePrompt: true,
        promptMessage: '영수증 내용을 수정하려면 관리자 비밀번호를 입력해주세요.'
      });
      if (!pw) return;
      verifiedPassword = pw;
    }`
);

// Add delete button in receipt detail header (near close button)
comm = comm.replace(
  /<button onClick=\{handleStartEditReceipt\}/,
  `<button onClick={handleDeleteReceipt}
                        className="w-9 h-9 flex items-center justify-center rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500/40 transition-colors"
                        title="삭제"
                      >
                        <span className="material-icons-round text-lg">delete</span>
                      </button>
                      <button onClick={handleStartEditReceipt}`
);

fs.writeFileSync('E:\\code-project\\jot\\components\\Community.tsx', comm, 'utf8');
console.log('Community.tsx: delete/edit permissions updated');
