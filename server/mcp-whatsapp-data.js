const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} = require("@modelcontextprotocol/sdk/types.js");
const path = require('path');
// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { getContactInfo, saveContact, getDebtInfo, logPaymentPromise } = require('./services/aiService');

// Create server instance
const server = new Server(
    {
        name: "whatsapp-data-mcp",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {},
        },
    }
);

// Tools Definition
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "get_contact_info",
                description: "Get contact details (name, email, tags, notes) for a given phone number.",
                inputSchema: {
                    type: "object",
                    properties: {
                        phone: { type: "string", description: "The phone number to look up (e.g., 628123456789)" }
                    },
                    required: ["phone"]
                }
            },
            {
                name: "save_contact",
                description: "Save or update a contact's information.",
                inputSchema: {
                    type: "object",
                    properties: {
                        name: { type: "string", description: "The name of the contact" },
                        phone: { type: "string", description: "The phone number of the contact" },
                        notes: { type: "string", description: "Any additional notes about the contact" }
                    },
                    required: ["name", "phone"]
                }
            },
            {
                name: "get_debt_info",
                description: "Retrieve debt information (amount, due date, status) for a specific phone number. Use this when the user asks about their bill or debt.",
                inputSchema: {
                    type: "object",
                    properties: {
                        phone: { type: "string", description: "The phone number of the customer" }
                    },
                    required: ["phone"]
                }
            },
            {
                name: "log_payment_promise",
                description: "Log a customer's promise to pay on a specific date. Use this when a debtor commits to paying.",
                inputSchema: {
                    type: "object",
                    properties: {
                        phone: { type: "string", description: "The phone number of the customer" },
                        date: { type: "string", description: "The promised payment date (e.g., 'Besok', '25 Des', or YYYY-MM-DD)" },
                        notes: { type: "string", description: "Additional context or amount promised" }
                    },
                    required: ["phone", "date"]
                }
            }
        ]
    };
});

// Tool Execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
        console.error(`[MCP WhatsApp Data] Executing tool: ${name}`);
        let result;
        if (name === 'get_contact_info') {
            result = await getContactInfo(args.phone);
        } else if (name === 'save_contact') {
            result = await saveContact(args);
        } else if (name === 'get_debt_info') {
            result = await getDebtInfo(args.phone);
        } else if (name === 'log_payment_promise') {
            result = await logPaymentPromise(args.phone, args.date, args.notes);
        } else {
            throw new Error(`Unknown tool: ${name}`);
        }
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(result, null, 2)
                }
            ]
        };
    } catch (error) {
        console.error(`[MCP WhatsApp Data] Error in ${name}:`, error);
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify({ error: error.message }, null, 2)
                }
            ],
            isError: true
        };
    }
});

// Start Server
async function runServer() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("[MCP WhatsApp Data] Running on Stdio transport");
}

runServer().catch(console.error);
