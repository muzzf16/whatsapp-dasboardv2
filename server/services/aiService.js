const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require('fs');
const path = require('path');
const db = require('../db');
const axios = require('axios');
const { normalizePhoneNumber } = require('../utils/security');
require('dotenv').config();

const CONFIG_PATH = path.join(__dirname, '../config/ai_config.json');

let model = null;
let currentConfig = null;

const DEFAULT_BANKING_INSTRUCTION = [
    'Anda adalah asisten pesan nasabah untuk operasional perbankan atau penagihan.',
    'Gunakan bahasa Indonesia yang profesional, singkat, sopan, dan tidak mengancam.',
    'Jangan meminta atau memproses PIN, OTP, CVV, password, kode akses, atau kredensial lain.',
    'Jangan mengirim data sensitif penuh seperti nomor rekening lengkap; arahkan nasabah ke kanal resmi untuk verifikasi.',
    'Jika nasabah meminta informasi yang membutuhkan verifikasi identitas, minta mereka menghubungi kanal resmi bank.',
    'Untuk komitmen pembayaran, catat tanggal dan ringkasan tanpa menjanjikan penghapusan denda atau keputusan kredit.'
].join(' ');

function getAiConfig() {
    try {
        if (!fs.existsSync(CONFIG_PATH)) {
            return {
                systemInstruction: "",
                modelName: "gemini-2.0-flash",
                apiKey: ""
            };
        }
        const data = fs.readFileSync(CONFIG_PATH, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error("Error reading AI config:", error);
        return { systemInstruction: "", modelName: "gemini-2.0-flash", apiKey: "" };
    }
}

function updateAiConfig(newConfig) {
    try {
        const current = getAiConfig();
        const updated = { ...current, ...newConfig };
        if (updated.apiKey === '********') {
            updated.apiKey = current.apiKey || '';
        }
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(updated, null, 2), 'utf8');

        // Force model re-initialization on next call
        model = null;
        currentConfig = null;

        return updated;
    } catch (error) {
        console.error("Error updating AI config:", error);
        throw error;
    }
}

// --- TOOLS IMPLEMENTATION ---

async function getContactInfo(phone) {
    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) return { error: "Valid phone number is required" };

    console.log('[Tool] getContactInfo called');
    return new Promise((resolve, reject) => {
        // Strip non-numeric chars for better matching, though DB likely has them clean or not.
        // Let's try exact match first.
        db.get('SELECT name, phone, email, tags, notes FROM contacts WHERE phone = ?', [normalizedPhone], (err, row) => {
            if (err) {
                console.error("Error in getContactInfo:", err);
                resolve({ error: "Database error" });
            } else if (row) {
                resolve(row);
            } else {
                resolve({ found: false, message: "Contact not found in database" });
            }
        });
    });
}

async function saveContact({ name, phone, notes }) {
    const normalizedPhone = normalizePhoneNumber(phone);
    console.log('[Tool] saveContact called');
    return new Promise((resolve, reject) => {
        if (!normalizedPhone) return resolve({ error: "Valid phone number is required" });

        // Check if exists
        db.get('SELECT id FROM contacts WHERE phone = ?', [normalizedPhone], (err, row) => {
            if (err) {
                resolve({ error: "Database error checking contact" });
                return;
            }
            if (row) {
                // Update
                db.run('UPDATE contacts SET name = ?, notes = ? WHERE id = ?', [name, notes || '', row.id], function (err) {
                    if (err) resolve({ error: "Failed to update contact" });
                    else resolve({ success: true, message: "Contact updated", id: row.id });
                });
            } else {
                // Insert
                db.run('INSERT INTO contacts (name, phone, notes) VALUES (?, ?, ?)', [name, normalizedPhone, notes || ''], function (err) {
                    if (err) resolve({ error: "Failed to create contact" });
                    else resolve({ success: true, message: "Contact created", id: this.lastID });
                });
            }
        });
    });
}

// --- NEW COLLECTION TOOLS ---
const googleSheetsService = require('./googleSheetsService');

async function getDebtInfo(phone) {
    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) return { error: "Valid phone number is required" };

    console.log('[Tool] getDebtInfo called');
    try {
        const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
        if (!spreadsheetId) return { error: "Spreadsheet ID not configured" };

        const rows = await googleSheetsService.getCollectionData(spreadsheetId, 'DataNasabah!A2:H');
        // Clean phone number (remove non-digits)
        const cleanPhone = normalizedPhone;

        // Find by phone (check both raw and 62 format)
        const customer = rows.find(r => {
            const rPhone = r.phone.replace(/\D/g, '');
            return rPhone === cleanPhone || rPhone.endsWith(cleanPhone) || cleanPhone.endsWith(rPhone);
        });

        if (customer) {
            return {
                found: true,
                name: customer.name,
                amount: customer.amount,
                dueDate: customer.dueDate,
                status: customer.status,
                lastReminded: customer.lastReminded,
                notes: customer.notes
            };
        }
        return { found: false, message: "No debt record found for this number." };
    } catch (err) {
        console.error("Error in getDebtInfo:", err);
        return { error: "Failed to retrieve debt info" };
    }
}

async function logPaymentPromise(phone, date, notes) {
    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) return { error: "Valid phone number is required" };

    console.log('[Tool] logPaymentPromise called');
    try {
        const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
        if (!spreadsheetId) return { error: "Spreadsheet ID not configured" };

        const rows = await googleSheetsService.getCollectionData(spreadsheetId, 'DataNasabah!A2:H');
        // Clean phone number (remove non-digits)
        const cleanPhone = normalizedPhone;

        const customer = rows.find(r => {
            const rPhone = r.phone.replace(/\D/g, '');
            return rPhone === cleanPhone || rPhone.endsWith(cleanPhone) || cleanPhone.endsWith(rPhone);
        });

        if (customer) {
            const range = `DataNasabah!G${customer.rowIndex}`; // Assuming Col G is Notes/Catatan
            const newNotes = `${customer.notes ? customer.notes + '. ' : ''}Janji bayar: ${date}. ${notes || ''}`;
            await googleSheetsService.updateRow(spreadsheetId, range, [newNotes]);
            return { success: true, message: `Payment promise logged for ${customer.name}` };
        }
        return { success: false, message: "Customer not found" };

    } catch (err) {
        console.error("Error in logPaymentPromise:", err);
        return { error: "Failed to log promise" };
    }
}

const tools = [
    {
        functionDeclarations: [
            // ... existing tools ...
            {
                name: "get_contact_info",
                description: "Get contact details (name, email, tags, notes) for a given phone number.",
                parameters: {
                    type: "OBJECT",
                    properties: {
                        phone: { type: "STRING", description: "The phone number to look up (e.g., 628123456789)" }
                    },
                    required: ["phone"]
                }
            },
            {
                name: "save_contact",
                description: "Save or update a contact's information.",
                parameters: {
                    type: "OBJECT",
                    properties: {
                        name: { type: "STRING", description: "The name of the contact" },
                        phone: { type: "STRING", description: "The phone number of the contact" },
                        notes: { type: "STRING", description: "Any additional notes about the contact" }
                    },
                    required: ["name", "phone"]
                }
            },
            {
                name: "get_debt_info",
                description: "Retrieve debt information (amount, due date, status) for a specific phone number. Use this when the user asks about their bill or debt.",
                parameters: {
                    type: "OBJECT",
                    properties: {
                        phone: { type: "STRING", description: "The phone number of the customer" }
                    },
                    required: ["phone"]
                }
            },
            {
                name: "log_payment_promise",
                description: "Log a customer's promise to pay on a specific date. Use this when a debtor commits to paying.",
                parameters: {
                    type: "OBJECT",
                    properties: {
                        phone: { type: "STRING", description: "The phone number of the customer" },
                        date: { type: "STRING", description: "The promised payment date (e.g., 'Besok', '25 Des', or YYYY-MM-DD)" },
                        notes: { type: "STRING", description: "Additional context or amount promised" }
                    },
                    required: ["phone", "date"]
                }
            }
        ]
    }
];

function getModel() {
    const config = getAiConfig();
    const apiKey = config.apiKey || process.env.GEMINI_API_KEY;

    if (!apiKey) {
        console.warn("AI is disabled. No API key found.");
        return null;
    }

    const comparableConfig = JSON.stringify({
        modelName: config.modelName || 'gemini-2.0-flash',
        systemInstruction: config.systemInstruction || ''
    });

    if (model && currentConfig === comparableConfig) {
        return model;
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    model = genAI.getGenerativeModel({
        model: config.modelName || 'gemini-2.0-flash',
        systemInstruction: [DEFAULT_BANKING_INSTRUCTION, config.systemInstruction || ''].filter(Boolean).join('\n\n'),
        tools
    });
    currentConfig = comparableConfig;
    return model;
}


const sessionCache = {};

async function createSession(senderPhone) {
    try {
        const response = await axios.post('http://localhost:1980/v1/agent/session', {
            yolo: true,
            enable_skills: false,
            enable_agents_md: false
        });
        const sessionId = response.data.session_id;
        sessionCache[senderPhone] = sessionId;
        console.log(`[AI Agent] Created new session ${sessionId} for ${senderPhone}`);
        return sessionId;
    } catch (error) {
        console.error("[AI Agent] Error creating session:", error.message);
        throw error;
    }
}

async function sendChatMessage(sessionId, content) {
    try {
        const response = await axios.post(`http://localhost:1980/v1/agent/session/${sessionId}/chat`, {
            content: content
        }, {
            responseType: 'stream'
        });

        return new Promise((resolve, reject) => {
            let fullText = '';
            let buffer = '';

            response.data.on('data', (chunk) => {
                buffer += chunk.toString();
                let boundary = buffer.indexOf('\n\n');
                while (boundary !== -1) {
                    const block = buffer.slice(0, boundary);
                    buffer = buffer.slice(boundary + 2);

                    const lines = block.split('\n');
                    let eventType = '';
                    for (const line of lines) {
                        if (line.startsWith('event: ')) {
                            eventType = line.slice(7).trim();
                        } else if (line.startsWith('data: ')) {
                            const dataStr = line.slice(6).trim();
                            if (dataStr) {
                                try {
                                    const parsed = JSON.parse(dataStr);
                                    if (eventType === 'text_delta' && parsed.content) {
                                        fullText += parsed.content;
                                    }
                                } catch (e) {
                                    // Ignore JSON parse errors for partial chunks
                                }
                            }
                        }
                    }

                    boundary = buffer.indexOf('\n\n');
                }
            });

            response.data.on('end', () => {
                resolve(fullText.trim());
            });

            response.data.on('error', (err) => {
                reject(err);
            });
        });
    } catch (error) {
        console.error("[AI Agent] Error in chat request:", error.message);
        throw error;
    }
}

function stripToolCalls(text) {
    if (!text) return "";
    let cleaned = text;
    // Strip XML blocks: <tool_call>...</tool_call>, <tool_calls>...</tool_calls>, <tool_response>...</tool_response>
    cleaned = cleaned.replace(/<tool_call>[\s\S]*?<\/tool_call>/g, '');
    cleaned = cleaned.replace(/<tool_calls>[\s\S]*?<\/tool_calls>/g, '');
    cleaned = cleaned.replace(/<tool_response>[\s\S]*?<\/tool_response>/g, '');
    
    // Strip markdown code blocks that look like tool calls (xml or json containing "name" and "arguments")
    cleaned = cleaned.replace(/```(?:xml|json)[\s\S]*?```/g, '');
    
    // Clean up excessive whitespace/newlines
    cleaned = cleaned.replace(/\n\s*\n\s*\n/g, '\n\n');
    return cleaned.trim();
}

async function generateReply(incomingMessage, senderPhone) {
    const normalizedSenderPhone = normalizePhoneNumber(senderPhone) || '628999999999';

    try {
        let sessionId = sessionCache[normalizedSenderPhone];
        let isNew = false;
        if (!sessionId) {
            sessionId = await createSession(normalizedSenderPhone);
            isNew = true;
        }

        const prompt = isNew 
            ? `[SISTEM: ${DEFAULT_BANKING_INSTRUCTION}. Nomor WA pengirim: ${normalizedSenderPhone}. Gunakan tools mcp__whatsapp-data__get_contact_info, mcp__whatsapp-data__save_contact, mcp__whatsapp-data__get_debt_info, atau mcp__whatsapp-data__log_payment_promise bila diperlukan. Untuk memanggil tool, gunakan format XML: <tool_call>{"name":"nama_tool","arguments":{...}}</tool_call> tanpa markdown code block. Jangan bocorkan PIN/OTP/password/nomor rekening lengkap.] Pertanyaan nasabah: ${incomingMessage}`
            : incomingMessage;

        try {
            const reply = await sendChatMessage(sessionId, prompt);
            return stripToolCalls(reply);
        } catch (chatError) {
            console.warn(`[AI Agent] Chat failed for session ${sessionId}, retrying with new session...`, chatError.message);
            delete sessionCache[normalizedSenderPhone];
            sessionId = await createSession(normalizedSenderPhone);
            const retryPrompt = `[SISTEM: ${DEFAULT_BANKING_INSTRUCTION}. Nomor WA pengirim: ${normalizedSenderPhone}. Gunakan tools mcp__whatsapp-data__get_contact_info, mcp__whatsapp-data__save_contact, mcp__whatsapp-data__get_debt_info, atau mcp__whatsapp-data__log_payment_promise bila diperlukan. Untuk memanggil tool, gunakan format XML: <tool_call>{"name":"nama_tool","arguments":{...}}</tool_call> tanpa markdown code block. Jangan bocorkan PIN/OTP/password/nomor rekening lengkap.] Pertanyaan nasabah: ${incomingMessage}`;
            const retryReply = await sendChatMessage(sessionId, retryPrompt);
            return stripToolCalls(retryReply);
        }
    } catch (error) {
        console.error("[AI Agent] Error generating agent reply:", error.message);
        return "Maaf, terjadi gangguan koneksi pada layanan asisten kami saat ini. Silakan coba beberapa saat lagi.";
    }
}

module.exports = { 
    generateReply, 
    getAiConfig, 
    updateAiConfig,
    getContactInfo,
    saveContact,
    getDebtInfo,
    logPaymentPromise
};
