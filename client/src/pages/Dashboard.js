import React, { useState, useEffect, useRef, useContext } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { API_URL } from '../lib/api';
import { AuthContext } from '../context/AuthContext';
import Notification from '../components/Notification';
import ConnectionManager from '../components/ConnectionManager';
import BroadcastSender from '../components/BroadcastSender';
import WebhookManager from '../components/WebhookManager';
import ScheduledMessageManager from '../components/ScheduledMessageManager';
import ExcelUpload from '../components/ExcelUpload';
import Layout from '../components/Layout';
import AISettings from '../components/AISettings';
import DashboardContent from '../components/DashboardContent';
import ContactManager from './ContactManager';
import UserManagement from './UserManagement';
import ApprovalsManager from './ApprovalsManager';
import FileManager from '../components/FileManager';
import WhatsAppChatView from '../components/WhatsAppChatView';
import { Radio, CalendarClock, Webhook, Bot, PlugZap } from 'lucide-react';

// Konfigurasi sub-menu untuk halaman "Tools".
// Dengan pendekatan metadata seperti ini, penambahan tab baru cukup tambah 1 objek di array ini.
const TOOL_TABS = [
    { id: 'broadcast', label: 'Broadcast', icon: Radio, description: 'Kirim pesan massal ke banyak nomor.' },
    { id: 'schedule', label: 'Schedule', icon: CalendarClock, description: 'Jadwalkan pesan manual atau via Excel.' },
    { id: 'webhook', label: 'Webhook', icon: Webhook, description: 'Integrasi notifikasi realtime ke endpoint Anda.' },
    { id: 'ai-config', label: 'AI Config', icon: Bot, description: 'Kelola konfigurasi AI dan auto-reply.' },
];

export default function Dashboard() {
    const { token, user } = useContext(AuthContext);
    const [connections, setConnections] = useState([]);
    const [activeConnectionId, setActiveConnectionId] = useState('');
    const [newConnectionId, setNewConnectionId] = useState('');

    const [qrCodes, setQrCodes] = useState({});
    const [diagnostics, setDiagnostics] = useState(null);
    const [messages, setMessages] = useState([]);
    const [outgoingMessages, setOutgoingMessages] = useState([]);
    const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'whatsapp', 'account_manager', 'file_manager', 'tools'
    const [selectedConversationId, setSelectedConversationId] = useState('');
    const [conversationSearch, setConversationSearch] = useState('');
    const [isNewChatMode, setIsNewChatMode] = useState(false);
    const [isMobileThreadOpen, setIsMobileThreadOpen] = useState(false);

    // Sub-tabs for Tools
    const [activeToolTab, setActiveToolTab] = useState('broadcast');

    const [sendTo, setSendTo] = useState('');
    const [sendMessageText, setSendMessageText] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [isSending, setIsSending] = useState(false);
    const [sendPolicy, setSendPolicy] = useState(null);

    const [broadcastNumbers, setBroadcastNumbers] = useState('');
    const [broadcastMessage, setBroadcastMessage] = useState('');
    const [broadcastDelay, setBroadcastDelay] = useState(1000);
    const [isBroadcasting, setIsBroadcasting] = useState(false);

    const [webhookUrl, setWebhookUrl] = useState('');
    const [webhookSecret, setWebhookSecret] = useState('');
    const [isSavingWebhook, setIsSavingWebhook] = useState(false);

    const [notification, setNotification] = useState({ message: '', type: '' });

    const activeConnectionRef = useRef('');
    const socketRef = useRef(null);
    const canSendMessages = ['user', 'operator', 'supervisor', 'admin'].includes(user?.role);

    const showNotification = (message, type) => {
        setNotification({ message, type });
        setTimeout(() => setNotification({ message: '', type: '' }), 4000);
    };

    const formatPhoneNumber = (input) => {
        if (!input) return null;
        const digits = input.replace(/\D/g, '');
        if (digits.length === 0) return null;
        let formatted = '';
        if (digits.startsWith('0')) {
            formatted = '62' + digits.substring(1);
        } else if (digits.startsWith('62')) {
            formatted = digits;
        } else {
            formatted = '62' + digits;
        }
        if (!formatted.startsWith('62') || formatted.length < 12 || formatted.length > 15) {
            return null;
        }
        return formatted;
    };

    useEffect(() => {
        activeConnectionRef.current = activeConnectionId;
    }, [activeConnectionId]);

    useEffect(() => {
        const fetchConnections = async () => {
            try {
                const res = await axios.get(`${API_URL}/api/connections`);
                setConnections(res.data);
                if (res.data.length > 0 && !activeConnectionRef.current) {
                    setActiveConnectionId(res.data[0].connectionId);
                }
            } catch (error) {
                console.error("Error fetching connections:", error);
            }
        };

        fetchConnections();
        const fetchInitialData = async () => {
            try {
                const webhookRes = await axios.get(`${API_URL}/api/webhook`);
                setWebhookUrl(webhookRes.data.webhookUrl);
                setWebhookSecret(webhookRes.data.webhookSecret);
            } catch (error) {
                console.error("Error fetching initial data:", error);
                showNotification('Gagal memuat data awal.', 'error');
            }
        };

        fetchInitialData();
    }, []);

    useEffect(() => {
        if (!token) {
            return undefined;
        }

        const socket = io(API_URL, {
            path: '/socket.io',
            transports: ['websocket', 'polling'],
            withCredentials: true,
            auth: { token },
        });
        socketRef.current = socket;

        socket.on('status', async ({ connectionId, status, reason }) => {
            setConnections(prev => prev.map(c => c.connectionId === connectionId ? { ...c, status } : c));
            if (status === 'logged out') {
                showNotification(`Koneksi ${connectionId} telah logout. ${reason ? `(${reason})` : ''}`, 'error');
                if (connectionId === activeConnectionRef.current) {
                    try {
                        const diagRes = await axios.get(`${API_URL}/api/${connectionId}/diagnostics`);
                        setDiagnostics(diagRes.data.data);
                    } catch (err) {
                        // ignore
                    }
                }
            }
        });

        socket.on('connect', () => {
            console.info('Socket connected to', API_URL, 'id:', socket.id);
        });

        socket.on('connect_error', (error) => {
            console.error('Socket connect error:', error);
            showNotification('Gagal terhubung ke server realtime (websocket). Periksa URL backend atau koneksi.', 'error');
        });

        socket.on('qr_code', ({ connectionId, qrUrl }) => {
            console.log(`QR Code received for ${connectionId}:`, qrUrl ? 'URL present' : 'null');
            setQrCodes(prev => ({ ...prev, [connectionId]: qrUrl }));
        });

        socket.on('new_message', ({ connectionId, log }) => {
            if (connectionId === activeConnectionRef.current) {
                setMessages(prevMessages => [log, ...prevMessages]);
                showNotification(`Pesan baru dari ${log.senderName || log.from?.split('@')[0] || 'Seseorang'}`, 'info');
            }
        });

        socket.on('new_outgoing_message', ({ connectionId, log }) => {
            if (connectionId === activeConnectionRef.current) {
                setOutgoingMessages(prevOutgoingMessages => [log, ...prevOutgoingMessages]);
                setSendPolicy((prevPolicy) => {
                    if (!prevPolicy) return prevPolicy;
                    return {
                        ...prevPolicy,
                        userDaily: log.initiatedByUserId === user?.id ? {
                            ...prevPolicy.userDaily,
                            sent: prevPolicy.userDaily.sent + 1,
                            remaining: Math.max(prevPolicy.userDaily.remaining - 1, 0),
                        } : prevPolicy.userDaily,
                        sessionDaily: {
                            ...prevPolicy.sessionDaily,
                            sent: prevPolicy.sessionDaily.sent + 1,
                            remaining: Math.max(prevPolicy.sessionDaily.remaining - 1, 0),
                        },
                    };
                });
            }
        });

        return () => {
            socket.off('status');
            socket.off('qr_code');
            socket.off('new_message');
            socket.off('new_outgoing_message');
            socket.disconnect();
            socketRef.current = null;
        };
    }, [token, user?.id]);

    useEffect(() => {
        const fetchConnectionData = async () => {
            if (activeConnectionId) {
                try {
                    const messagesRes = await axios.get(`${API_URL}/api/${activeConnectionId}/messages`);
                    setMessages(messagesRes.data.messages);
                    const outgoingMessagesRes = await axios.get(`${API_URL}/api/${activeConnectionId}/outgoing-messages`);
                    setOutgoingMessages(outgoingMessagesRes.data.messages);
                    const qrRes = await axios.get(`${API_URL}/api/${activeConnectionId}/qrcode`);
                    setQrCodes(prev => ({ ...prev, [activeConnectionId]: qrRes.data.qrUrl }));
                    try {
                        const diagRes = await axios.get(`${API_URL}/api/${activeConnectionId}/diagnostics`);
                        setDiagnostics(diagRes.data.data);
                    } catch (err) {
                        setDiagnostics(null);
                    }
                    if (canSendMessages) {
                        try {
                            const sendPolicyRes = await axios.get(`${API_URL}/api/${activeConnectionId}/send-policy`);
                            setSendPolicy(sendPolicyRes.data.data);
                        } catch (err) {
                            setSendPolicy(null);
                        }
                    } else {
                        setSendPolicy(null);
                    }
                } catch (error) {
                    console.error(`Error fetching data for ${activeConnectionId}:`, error);
                }
            } else {
                setSendPolicy(null);
            }
        };
        fetchConnectionData();
    }, [activeConnectionId, canSendMessages]);

    const handleStartConnection = async (connectionId) => {
        try {
            await axios.post(`${API_URL}/api/connections/start`, { connectionId });
            setConnections(prev => {
                const exists = prev.find(c => c.connectionId === connectionId);
                if (exists) {
                    return prev.map(c => c.connectionId === connectionId ? { ...c, status: 'connecting' } : c);
                }
                return [...prev, { connectionId, status: 'connecting' }];
            });
            if (!activeConnectionId) setActiveConnectionId(connectionId);
            setActiveConnectionId(connectionId);
            showNotification(`Koneksi ${connectionId} dimulai.`, 'success');
        } catch (error) {
            console.error("Error starting connection:", error);
            showNotification('Gagal memulai koneksi.', 'error');
        }
    };

    const handleAddConnection = async () => {
        if (!newConnectionId) {
            showNotification('Connection ID harus diisi.', 'error');
            return;
        }
        await handleStartConnection(newConnectionId);
        setNewConnectionId('');
    };

    const handleDisconnectConnection = async (connectionId) => {
        try {
            await axios.post(`${API_URL}/api/connections/disconnect`, { connectionId });
            setConnections(prev => prev.filter(c => c.connectionId !== connectionId));
            if (activeConnectionId === connectionId) {
                setActiveConnectionId(connections[0]?.connectionId || '');
            }
            showNotification(`Koneksi ${connectionId} diputus.`, 'success');
        } catch (error) {
            console.error("Error disconnecting connection:", error);
            showNotification('Gagal memutus koneksi.', 'error');
        }
    };

    const handleReinitConnection = async (connectionId) => {
        if (!window.confirm(`Apakah Anda yakin ingin menginisiasi ulang koneksi ${connectionId}? Ini akan menghapus status autentikasi dan menghasilkan QR baru.`)) return;
        try {
            await axios.post(`${API_URL}/api/connections/${connectionId}/reinit`);
            showNotification(`Koneksi ${connectionId} diinisiasi ulang. Scan QR baru untuk re-auth.`, 'success');
        } catch (error) {
            console.error("Error reinitializing connection:", error);
            showNotification('Gagal menginisiasi ulang koneksi.', 'error');
        }
    };

    const handleDisconnectAllConnections = async () => {
        try {
            await axios.post(`${API_URL}/api/connections/disconnect-all`);
            setConnections([]);
            setActiveConnectionId('');
            showNotification('Semua koneksi diputus.', 'success');
        } catch (error) {
            console.error("Error disconnecting all connections:", error);
            showNotification('Gagal memutus semua koneksi.', 'error');
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file && file.size > 25 * 1024 * 1024) {
            showNotification('Ukuran file tidak boleh melebihi 25MB.', 'error');
            e.target.value = null;
            setSelectedFile(null);
            return;
        }
        setSelectedFile(file);
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        const activeConnection = connections.find(c => c.connectionId === activeConnectionId);
        if (!sendTo) {
            showNotification('Nomor telepon harus diisi.', 'error');
            return;
        }
        const formattedNumber = formatPhoneNumber(sendTo);
        if (!formattedNumber) {
            showNotification('Nomor telepon tidak valid. Silakan gunakan format nomor Indonesia (misal: 081234567890 atau +6281234567890).', 'error');
            return;
        }
        if (!sendMessageText && !selectedFile) {
            showNotification('Pesan atau file harus diisi.', 'error');
            return;
        }
        if (activeConnection?.status !== 'connected') {
            showNotification('Status koneksi tidak terhubung.', 'error');
            return;
        }
        setIsSending(true);

        let fileData = null;
        if (selectedFile) {
            const reader = new FileReader();
            reader.readAsDataURL(selectedFile);
            reader.onload = async () => {
                const base64 = reader.result.split(',')[1];
                fileData = {
                    name: selectedFile.name,
                    type: selectedFile.type,
                    base64: base64,
                };
                await sendMessageRequest(fileData, formattedNumber);
            };
            reader.onerror = (error) => {
                console.error("Error reading file:", error);
                showNotification('Gagal membaca file.', 'error');
                setIsSending(false);
            };
        } else {
            await sendMessageRequest(null, formattedNumber);
        }
    };

    const sendMessageRequest = async (file, formattedNumber) => {
        try {
            await axios.post(`${API_URL}/api/${activeConnectionId}/send-message`, {
                number: formattedNumber,
                message: sendMessageText,
                file: file,
            });
            showNotification('Pesan berhasil dikirim!', 'success');
            if (!selectedConversationId && !isNewChatMode) {
                setSendTo('');
            }
            setSendMessageText('');
            setSelectedFile(null);
            if (isNewChatMode && sendTo) {
                setSelectedConversationId(formattedNumber);
                setIsNewChatMode(false);
            }
            if (canSendMessages) {
                try {
                    const sendPolicyRes = await axios.get(`${API_URL}/api/${activeConnectionId}/send-policy`);
                    setSendPolicy(sendPolicyRes.data.data);
                } catch (policyError) {
                    setSendPolicy(null);
                }
            }
        } catch (error) {
            console.error("Error sending message:", error);
            showNotification(error.response?.data?.details || error.response?.data?.message || 'Gagal mengirim pesan.', 'error');
        } finally {
            setIsSending(false);
        }
    }

    const handleBroadcastMessage = async (e) => {
        e.preventDefault();
        const activeConnection = connections.find(c => c.connectionId === activeConnectionId);
        if (!broadcastNumbers || !broadcastMessage || activeConnection?.status !== 'connected') {
            showNotification('Nomor dan pesan broadcast harus diisi, dan status harus terhubung.', 'error');
            return;
        }
        setIsBroadcasting(true);
        const numbers = broadcastNumbers.split('\n').map(n => n.trim()).filter(n => n.length > 0);
        const formattedNumbers = numbers.map(formatPhoneNumber);
        if (formattedNumbers.some(num => num === null)) {
            showNotification('Ada nomor telepon yang tidak valid. Silakan periksa daftar nomor.', 'error');
            setIsBroadcasting(false);
            return;
        }
        try {
            await axios.post(`${API_URL}/api/${activeConnectionId}/broadcast-message`, {
                numbers: formattedNumbers,
                message: broadcastMessage,
                delay: broadcastDelay,
            });
            showNotification('Pesan broadcast berhasil dikirim!', 'success');
            setBroadcastNumbers('');
            setBroadcastMessage('');
            if (canSendMessages) {
                try {
                    const sendPolicyRes = await axios.get(`${API_URL}/api/${activeConnectionId}/send-policy`);
                    setSendPolicy(sendPolicyRes.data.data);
                } catch (policyError) {
                    setSendPolicy(null);
                }
            }
        } catch (error) {
            console.error("Error sending broadcast message:", error);
            showNotification(error.response?.data?.details || error.response?.data?.message || 'Gagal mengirim pesan broadcast.', 'error');
        } finally {
            setIsBroadcasting(false);
        }
    };

    const handleSaveWebhook = async (e) => {
        e.preventDefault();
        setIsSavingWebhook(true);
        try {
            await axios.post(`${API_URL}/api/webhook`, { url: webhookUrl, secret: webhookSecret });
            showNotification('Pengaturan webhook berhasil disimpan!', 'success');
        } catch (error) {
            console.error("Error saving webhook:", error);
            showNotification(error.response?.data?.details || error.response?.data?.message || 'Gagal menyimpan pengaturan webhook.', 'error');
        } finally {
            setIsSavingWebhook(false);
        }
    };

    const activeConnection = connections.find(c => c.connectionId === activeConnectionId);

    const renderContent = () => {
        // Renderer konten berdasarkan sub-tab tools yang aktif.
        // Dipisah agar blok return utama lebih mudah dibaca junior developer.
        const renderToolContent = () => {
            switch (activeToolTab) {
                case 'broadcast':
                    return (
                        <BroadcastSender
                            broadcastNumbers={broadcastNumbers}
                            setBroadcastNumbers={setBroadcastNumbers}
                            broadcastMessage={broadcastMessage}
                            setBroadcastMessage={setBroadcastMessage}
                            activeConnection={activeConnection}
                            isBroadcasting={isBroadcasting}
                            onBroadcastMessage={handleBroadcastMessage}
                            broadcastDelay={broadcastDelay}
                            setBroadcastDelay={setBroadcastDelay}
                        />
                    );
                case 'schedule':
                    return (
                        <div className="space-y-6 max-w-5xl mx-auto w-full">
                            <ExcelUpload
                                activeConnectionId={activeConnectionId}
                                status={activeConnection?.status}
                            />
                            <ScheduledMessageManager
                                activeConnectionId={activeConnectionId}
                                status={activeConnection?.status}
                            />
                        </div>
                    );
                case 'webhook':
                    return (
                        <WebhookManager
                            webhookUrl={webhookUrl}
                            setWebhookUrl={setWebhookUrl}
                            webhookSecret={webhookSecret}
                            setWebhookSecret={setWebhookSecret}
                            isSavingWebhook={isSavingWebhook}
                            onSaveWebhook={handleSaveWebhook}
                        />
                    );
                case 'ai-config':
                    return <AISettings />;
                default:
                    return null;
            }
        };

        if (activeTab === 'tools') {
            // Ambil metadata tab aktif (icon/label/description) untuk ditampilkan di header workspace.
            const activeTool = TOOL_TABS.find((tab) => tab.id === activeToolTab) || TOOL_TABS[0];

            return (
                <div className="flex flex-col h-full bg-transparent">
                    <div className="bg-white/85 backdrop-blur border-b border-slate-200 px-4 md:px-6 py-3 md:py-4">
                        <div className="flex flex-col gap-3 max-w-5xl mx-auto w-full">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                                <PlugZap className="w-4 h-4 text-emerald-600" />
                                Tools Workspace
                            </div>

                            {/* Wrapper horizontal-scroll untuk layar kecil agar tab tidak terpotong. */}
                            <div className="overflow-x-auto">
                                <div className="inline-flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl min-w-max">
                                    {TOOL_TABS.map((tool) => {
                                        const Icon = tool.icon;
                                        const isActive = activeToolTab === tool.id;

                                        return (
                                            // Tombol tab generik: style aktif/inaktif dipisah via conditional class.
                                            <button
                                                key={tool.id}
                                                onClick={() => setActiveToolTab(tool.id)}
                                                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-sm transition-all whitespace-nowrap border ${
                                                    isActive
                                                        ? 'bg-white text-emerald-700 border-emerald-100 shadow-sm'
                                                        : 'text-slate-600 border-transparent hover:text-slate-800 hover:bg-white/70'
                                                }`}
                                            >
                                                <Icon className="w-4 h-4" />
                                                {tool.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="text-xs text-slate-500">{activeTool.description}</div>

                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 md:p-6">
                        {renderToolContent()}
                    </div>
                </div>
            );
        }

        switch (activeTab) {
            case 'dashboard':
                return (
                    <DashboardContent
                        activeConnection={activeConnection}
                        connections={connections}
                        messages={messages}
                    />
                );
            case 'account_manager':
                return (
                    <div className="h-full overflow-y-auto p-4 md:p-6">
                        <ConnectionManager
                            newConnectionId={newConnectionId}
                            setNewConnectionId={setNewConnectionId}
                            activeConnectionId={activeConnectionId}
                            setActiveConnectionId={setActiveConnectionId}
                            connections={connections}
                            onAddConnection={handleAddConnection}
                            onStartConnection={handleStartConnection}
                            onDisconnect={handleDisconnectConnection}
                            onReinitConnection={handleReinitConnection}
                            onDisconnectAll={handleDisconnectAllConnections}
                            qrCodeUrl={qrCodes[activeConnectionId]}
                            diagnostics={diagnostics}
                        />
                    </div>
                );
            case 'whatsapp':
                return (
                    <WhatsAppChatView
                        activeConnection={activeConnection}
                        messages={messages}
                        outgoingMessages={outgoingMessages}
                        selectedConversationId={selectedConversationId}
                        setSelectedConversationId={setSelectedConversationId}
                        conversationSearch={conversationSearch}
                        setConversationSearch={setConversationSearch}
                        isNewChatMode={isNewChatMode}
                        setIsNewChatMode={setIsNewChatMode}
                        isMobileThreadOpen={isMobileThreadOpen}
                        setIsMobileThreadOpen={setIsMobileThreadOpen}
                        sendTo={sendTo}
                        setSendTo={setSendTo}
                        sendMessageText={sendMessageText}
                        setSendMessageText={setSendMessageText}
                        selectedFile={selectedFile}
                        setSelectedFile={setSelectedFile}
                        isSending={isSending}
                        sendPolicy={sendPolicy}
                        onSendMessage={handleSendMessage}
                        onFileChange={handleFileChange}
                    />
                )
            case 'file_manager':
                return <div className="h-full overflow-y-auto p-4 md:p-6"><FileManager /></div>;
            case 'contacts':
                return <div className="p-4 md:p-6 h-full overflow-y-auto"><ContactManager /></div>;
            case 'users':
                return <div className="p-4 md:p-6 h-full overflow-y-auto"><UserManagement /></div>;
            case 'approvals':
                return <div className="h-full overflow-y-auto"><ApprovalsManager /></div>;
            default:
                return (
                    <div className="p-4 md:p-6">Select a menu item</div>
                );
        }
    };

    return (
        <Layout
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            activeConnection={activeConnection}
            onDisconnect={handleDisconnectConnection}
            connections={connections}
        >
            <div className="fixed top-4 right-4 z-50">
                <Notification message={notification.message} type={notification.type} onClose={() => setNotification({ message: '', type: '' })} />
            </div>
            {renderContent()}
        </Layout>
    );
}
