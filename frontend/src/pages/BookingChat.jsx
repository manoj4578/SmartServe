import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import chatService from '../services/chatService';
import {
  ArrowLeft, Send, Image as ImageIcon, X, AlertCircle,
  Loader2, MessageSquare, ShieldAlert, Lock, Wifi, WifiOff,
  CheckCheck,
} from 'lucide-react';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

const STATUS_LABELS = {
  accepted: 'Accepted',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const formatMsgTime = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const formatMsgDate = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatFileSize = (bytes) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

/**
 * Fetches and renders a private chat image via authenticated Axios Blob request.
 * Ensures attachments are never exposed via public static URLs.
 */
const SecureAttachmentImage = ({ bookingId, attachment, onOpen }) => {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    chatService
      .fetchAttachmentBlob(bookingId, attachment.id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bookingId, attachment.id]);

  if (failed) {
    return (
      <div className="chat-img-error">
        <AlertCircle size={16} aria-hidden="true" />
        <span>Image unavailable</span>
      </div>
    );
  }

  if (!src) {
    return (
      <div className="chat-img-skeleton" aria-label="Loading image">
        <Loader2 size={18} className="spin" aria-hidden="true" />
      </div>
    );
  }

  return (
    <button
      type="button"
      className="chat-img-btn"
      onClick={() => onOpen(src, attachment.original_name)}
      aria-label={`View image ${attachment.original_name}`}
    >
      <img src={src} alt={attachment.original_name || 'Shared attachment'} className="chat-img" />
    </button>
  );
};

export const BookingChat = () => {
  const { bookingId } = useParams();
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();

  const [booking, setBooking] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');
  const [actionError, setActionError] = useState('');

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  const [typingName, setTypingName] = useState('');
  const [lightbox, setLightbox] = useState(null);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const typingTimerRef = useRef(null);
  const stopTypingTimerRef = useRef(null);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, []);

  const appendMessageUnique = useCallback((msg) => {
    if (!msg || !msg.id) return;
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg];
    });
  }, []);

  // Load initial chat history & booking metadata
  useEffect(() => {
    let active = true;
    setLoading(true);
    setAccessError('');
    setActionError('');

    chatService
      .getMessages(bookingId)
      .then((res) => {
        if (!active) return;
        setBooking(res?.data?.booking || null);
        setMessages(res?.data?.messages || []);
      })
      .catch((err) => {
        if (!active) return;
        setAccessError(err.message || 'Unable to open chat for this booking.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  // Auto-scroll when messages arrive
  useEffect(() => {
    if (!loading) {
      scrollToBottom('auto');
    }
  }, [messages.length, loading, scrollToBottom]);

  // Join Socket.IO booking room & subscribe to real-time events
  useEffect(() => {
    if (!socket || !booking?.id) return;

    const numericId = Number(booking.id);

    const joinRoom = () => {
      socket.emit('join_booking_room', numericId, (ack) => {
        if (ack && ack.ok === false && ack.message) {
          setActionError(ack.message);
        }
      });
    };

    if (socket.connected) {
      joinRoom();
    }

    const onConnect = () => joinRoom();

    const onNewMessage = (msg) => {
      if (Number(msg?.booking_id) !== numericId) return;
      appendMessageUnique(msg);
      if (Number(msg.sender_id) !== Number(user?.id)) {
        setTypingName('');
      }
    };

    const onUserTyping = (data) => {
      if (Number(data?.bookingId) !== numericId) return;
      if (Number(data?.userId) === Number(user?.id)) return;
      if (data.isTyping) {
        setTypingName(data.name || 'Participant');
        clearTimeout(stopTypingTimerRef.current);
        stopTypingTimerRef.current = setTimeout(() => setTypingName(''), 3000);
      } else {
        setTypingName('');
      }
    };

    const onChatError = (err) => {
      if (Number(err?.bookingId) === numericId && err?.message) {
        setActionError(err.message);
      }
    };

    socket.on('connect', onConnect);
    socket.on('new_chat_message', onNewMessage);
    socket.on('user_typing', onUserTyping);
    socket.on('chat_error', onChatError);

    return () => {
      socket.emit('leave_booking_room', numericId);
      socket.off('connect', onConnect);
      socket.off('new_chat_message', onNewMessage);
      socket.off('user_typing', onUserTyping);
      socket.off('chat_error', onChatError);
      clearTimeout(stopTypingTimerRef.current);
    };
  }, [socket, booking?.id, user?.id, appendMessageUnique]);

  // Revoke local image preview URL on change / unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Clean up typing timers
  useEffect(() => {
    return () => {
      clearTimeout(typingTimerRef.current);
      clearTimeout(stopTypingTimerRef.current);
    };
  }, []);

  const handleTextChange = (e) => {
    setText(e.target.value);
    if (!socket || !booking?.can_send || !isConnected) return;

    socket.emit('typing_start', { bookingId: Number(booking.id) });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit('typing_stop', { bookingId: Number(booking.id) });
    }, 1500);
  };

  const clearSelectedFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e) => {
    setActionError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setActionError('Please choose a JPEG, PNG, or WebP image.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setActionError('Image size must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!booking?.can_send || sending) return;

    const trimmed = text.trim();
    if (!selectedFile && !trimmed) return;

    setSending(true);
    setActionError('');
    setUploadProgress(0);

    try {
      let res;
      if (selectedFile) {
        res = await chatService.uploadAttachment(
          bookingId,
          selectedFile,
          trimmed,
          (progressEvent) => {
            if (progressEvent.total) {
              setUploadProgress(
                Math.round((progressEvent.loaded * 100) / progressEvent.total)
              );
            }
          }
        );
      } else {
        res = await chatService.sendMessage(bookingId, trimmed);
      }

      const savedMsg = res?.data?.message;
      appendMessageUnique(savedMsg);
      setText('');
      clearSelectedFile();

      if (socket && isConnected) {
        socket.emit('typing_stop', { bookingId: Number(booking.id) });
      }
    } catch (err) {
      setActionError(err.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  };

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ textAlign: 'center', padding: '5rem 1rem' }} role="status">
          <div className="lf-spinner" style={{ width: 34, height: 34, margin: '0 auto 0.75rem' }} />
          <p style={{ color: '#71717a' }}>Opening conversation...</p>
        </div>
      </main>
    );
  }

  if (accessError || !booking) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ maxWidth: 620 }}>
          <div className="dir-empty-state">
            <ShieldAlert size={42} color="#dc2626" style={{ margin: '0 auto 0.75rem' }} />
            <h2 style={{ margin: '0 0 0.5rem' }}>Chat Unavailable</h2>
            <p style={{ color: '#71717a', maxWidth: 420, margin: '0 auto 1.25rem' }}>
              {accessError || 'You do not have access to this booking conversation.'}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to={`/bookings/${bookingId}`} className="addr-btn addr-btn--outline">
                Booking Details
              </Link>
              <Link to="/bookings" className="prov-primary-btn" style={{ textDecoration: 'none' }}>
                Back to Bookings
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const other = booking.other_participant || { name: 'Participant', role: '' };
  let lastDateLabel = '';

  return (
    <main className="chat-page">
      <div className="chat-shell">
        {/* Header */}
        <header className="chat-header">
          <div className="chat-header-left">
            <Link to={`/bookings/${booking.id}`} className="chat-back-btn" aria-label="Back to booking details">
              <ArrowLeft size={18} aria-hidden="true" />
            </Link>
            <div className="chat-avatar" aria-hidden="true">
              {(other.name || 'S').charAt(0).toUpperCase()}
            </div>
            <div className="chat-header-info">
              <h1 className="chat-header-name">{other.name}</h1>
              <p className="chat-header-meta">
                <span>{booking.booking_reference}</span>
                <span aria-hidden="true">·</span>
                <span>{booking.service_name}</span>
              </p>
            </div>
          </div>

          <div className="chat-header-right">
            <span className={`bk-status-pill ${booking.status === 'in_progress' ? 'progress' : booking.status}`}>
              {STATUS_LABELS[booking.status] || booking.status}
            </span>
            <span
              className={`chat-conn-pill ${isConnected ? 'online' : 'offline'}`}
              title={isConnected ? 'Connected for real-time updates' : 'Reconnecting...'}
            >
              {isConnected ? <Wifi size={12} aria-hidden="true" /> : <WifiOff size={12} aria-hidden="true" />}
              <span>{isConnected ? 'Live' : 'Offline'}</span>
            </span>
          </div>
        </header>

        {/* Inline error banner */}
        {actionError && (
          <div className="chat-error-bar" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError('')} aria-label="Dismiss error">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Messages Thread */}
        <section className="chat-messages" aria-label="Chat messages">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <MessageSquare size={38} color="#a1a1aa" aria-hidden="true" />
              <h2>No messages yet</h2>
              <p>
                {booking.can_send
                  ? 'Send a message or share a photo of the issue to coordinate with your booking partner.'
                  : 'No messages were exchanged during this booking.'}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = Number(msg.sender_id) === Number(user?.id);
              const dateLabel = formatMsgDate(msg.created_at);
              const showDate = dateLabel && dateLabel !== lastDateLabel;
              if (showDate) lastDateLabel = dateLabel;

              return (
                <React.Fragment key={msg.id}>
                  {showDate && (
                    <div className="chat-date-divider">
                      <span>{dateLabel}</span>
                    </div>
                  )}
                  <div className={`chat-row ${isMine ? 'mine' : 'theirs'}`}>
                    <div className={`chat-bubble ${isMine ? 'mine' : 'theirs'}`}>
                      {!isMine && <span className="chat-sender-name">{msg.sender_name}</span>}

                      {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                        <div className="chat-attachments">
                          {msg.attachments.map((att) => (
                            <SecureAttachmentImage
                              key={att.id}
                              bookingId={booking.id}
                              attachment={att}
                              onOpen={(src, name) => setLightbox({ src, name })}
                            />
                          ))}
                        </div>
                      )}

                      {msg.message && <p className="chat-text">{msg.message}</p>}

                      <span className="chat-meta">
                        {formatMsgTime(msg.created_at)}
                        {isMine && <CheckCheck size={13} aria-hidden="true" />}
                      </span>
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}

          {typingName && (
            <div className="chat-typing" role="status">
              {typingName} is typing...
            </div>
          )}

          <div ref={messagesEndRef} />
        </section>

        {/* Composer or Read-Only Notice */}
        {booking.can_send ? (
          <form className="chat-composer-wrap" onSubmit={handleSubmit}>
            {selectedFile && (
              <div className="chat-preview-bar">
                <img src={previewUrl} alt="Selected preview" className="chat-preview-thumb" />
                <div className="chat-preview-info">
                  <span className="chat-preview-name">{selectedFile.name}</span>
                  <span className="chat-preview-size">{formatFileSize(selectedFile.size)}</span>
                  {sending && uploadProgress > 0 && (
                    <div className="chat-upload-progress" aria-label={`Uploading ${uploadProgress}%`}>
                      <div className="chat-upload-fill" style={{ width: `${uploadProgress}%` }} />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="chat-preview-remove"
                  onClick={clearSelectedFile}
                  disabled={sending}
                  aria-label="Remove selected image"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="chat-composer">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleFileChange}
                disabled={sending}
              />
              <button
                type="button"
                className="chat-icon-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                title="Share image (JPEG, PNG, WebP · max 5 MB)"
                aria-label="Attach image"
              >
                <ImageIcon size={20} aria-hidden="true" />
              </button>

              <input
                type="text"
                className="chat-input"
                value={text}
                onChange={handleTextChange}
                placeholder={selectedFile ? 'Add a caption (optional)...' : 'Type a message...'}
                maxLength={2000}
                disabled={sending}
                aria-label="Message input"
              />

              <button
                type="submit"
                className="chat-send-btn"
                disabled={sending || (!text.trim() && !selectedFile)}
                aria-label="Send message"
              >
                {sending ? (
                  <Loader2 size={18} className="spin" aria-hidden="true" />
                ) : (
                  <Send size={18} aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="chat-hint">Supports JPEG, PNG, and WebP photos up to 5 MB.</p>
          </form>
        ) : (
          <div className="chat-readonly-bar" role="status">
            <Lock size={15} aria-hidden="true" />
            <span>{booking.blocked_reason || 'This conversation is read-only.'}</span>
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {lightbox && (
        <div
          className="chat-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="chat-lightbox-close"
            onClick={() => setLightbox(null)}
            aria-label="Close preview"
          >
            <X size={24} />
          </button>
          <img
            src={lightbox.src}
            alt={lightbox.name || 'Shared image'}
            className="chat-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </main>
  );
};

export default BookingChat;
