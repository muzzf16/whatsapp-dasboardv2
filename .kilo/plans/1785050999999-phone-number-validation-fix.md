# Phone Number Validation Fix Plan

## Problem
Frontend is sending internal IDs (e.g., `31937460703324`) instead of valid WhatsApp phone numbers to the backend API. The backend's `normalizePhoneNumber` function only checks length (8-16 digits) and prefixes `62` to numbers starting with `0`, allowing invalid strings to pass. Baileys then constructs a JID like `31937460703324@s.whatsapp.net`, which WhatsApp rejects, so messages are never delivered despite the API returning HTTP 200.

## Goal
Ensure that only valid E.164 phone numbers (Indonesian format) are sent from the frontend to `/api/{connectionId}/send-message`.

## Steps

### 1. Locate the frontend code that builds the send-message request
- Search for `sendMessage` or `axios.post(.../send-message)` in the React client (e.g., `src/pages/Dashboard.js`, `src/components/*`, `src/lib/api.js`).
- Identify where the `number` field is populated (likely from a form, contact list, or selected conversation).

### 2. Verify the data source
- Confirm that the variable used for `number` is the **actual phone number** from your contact/user data (e.g., `contact.phoneNumber`, `user.phone`).
- Ensure it is **not** an internal identifier such as:
  - Database record ID (`contactId`, `messageId`)
  - User session token
  - Any auto‑generated key

### 3. Add client‑side validation function
Insert a helper (e.g., in `src/lib/utils.js` or directly in the component) that checks the format before submitting:

```javascript
/**
 * Returns true if the string looks like a valid Indonesian WhatsApp number.
 * Accepts either:
 *   - E.164 format starting with 62 followed by 10‑12 digits (e.g., 6281234567890)
 *   - Local format starting with 0 followed by 9‑11 digits (will be normalized to 62…)
 */
export function isValidWhatsAppNumber(raw) {
  if (typeof raw !== 'string') return false;
  const digits = raw.replace(/\D/g, '');
  // Indonesian format: 62 + 10‑12 digits
  if (/^62[0-9]{10,12}$/.test(digits)) return true;
  // Local format: 0 + 9‑11 digits (will be normalized to 62…)
  if (/^0[0-9]{9,11}$/.test(digits)) return true;
  return false;
}
```

### 4. Use the validation before the request
In the submit handler (e.g., `handleSendMessage` in `Dashboard.js`):

```javascript
const handleSendMessage = async (e) => {
  e.preventDefault();
  const activeConnection = connections.find(c => c.connectionId === activeConnectionId);
  if (!sendTo || (!sendMessageText && !selectedFile) || activeConnection?.status !== 'connected') {
    showNotification('Nomor dan (pesan atau file) harus diisi, dan status harus terhubung.', 'error');
    return;
  }
  // ---- NEW VALIDATION ----
  if (!isValidWhatsAppNumber(sendTo)) {
    showNotification('Nomor telepon tidak valid. Gunakan format 08xxxxxxxx atau 628xxxxxxxx.', 'error');
    return;
  }
  // ------------------------
  setIsSending(true);
  // ... rest of the logic unchanged
};
```

### 5. Optional: Improve backend validation (defense‑in‑depth)
In `server/controllers/whatsappController.js` inside `sendMessageController`, after `normalizePhoneNumber`, add:

```javascript
const sample = number?.replace(/[^\d]/g, '');
if (!sample || sample.length < 10 || sample.length > 15) {
  return res.status(400).json({
    status: 'error',
    message: 'Nomor telepon tidak valid. Pastikan format 08xxxxxxxx atau 628xxxxxxxx.',
  });
}
```

### 6. Test the fix
- **Valid number**: Send a message to `6285740067368` (or `081234567890`). Expect delivery within seconds and a `new_outgoing_message` socket event.
- **Invalid number**: Attempt to send `31937460703324`. Expect a clear error notification from the frontend (or a 400 response from the backend) and **no** HTTP 200 response.

### 7. Monitoring
- Watch the backend logs for `[SEND] Sending to JID: ...` entries – the JID should now resemble `6281234567890@s.whatsapp.net`.
- Verify that outgoing messages appear in the database with correct `recipient` values.

## Expected Outcome
- Frontend shows accurate success/failure feedback.
- Messages are actually delivered to the recipient’s WhatsApp device(s).
- No more “sent but not delivered” confusion.