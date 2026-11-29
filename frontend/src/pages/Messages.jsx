import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Ban, Forward, Flag, ImagePlus, MessageCircle, MoreHorizontal, Palette, Search, Send, Sparkles, Users, X } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Notice from '../components/ui/Notice.jsx';
import { generateChatTheme, isGeneratedChatTheme } from '../chatThemeGenerator.js';

const messageTime = (date) => new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const chatThemes = [
  { id: 'sage', label: 'Sage' },
  { id: 'lilac', label: 'Lilac' },
  { id: 'peach', label: 'Peach' },
  { id: 'sky', label: 'Sky' },
  { id: 'butter', label: 'Butter' }
];
const reportReasons = [
  ['spam', 'Spam'],
  ['harassment', 'Harassment or bullying'],
  ['inappropriate', 'Inappropriate content'],
  ['impersonation', 'Impersonation'],
  ['other', 'Something else']
];
const mergeMessage = (items, message) => {
  const index = items.findIndex((item) => item._id === message._id);
  if (index < 0) return [...items, message];
  return items.map((item) => item._id === message._id ? message : item);
};

export default function Messages() {
  const { user, socket } = useAuth();
  const { username, groupId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [activeUser, setActiveUser] = useState(null);
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [theme, setTheme] = useState('sage');
  const [customTheme, setCustomTheme] = useState(null);
  const [themePrompt, setThemePrompt] = useState('');
  const [themeOpen, setThemeOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);
  const [requestPanel, setRequestPanel] = useState(searchParams.get('requests') === '1');
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [groupSaving, setGroupSaving] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [attachment, setAttachment] = useState(null);
  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [forwardUsername, setForwardUsername] = useState('');
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api('/messages'), api('/users/discover?limit=50'), api('/messages/requests')])
      .then(([messageData, peopleData, requestData]) => {
        if (!active) return;
        setConversations(messageData.conversations);
        setContacts(peopleData.users);
        setRequests(requestData.requests);
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setThemeOpen(false);
    setActionsOpen(false);
    setNotice('');
    if (!username) {
      setTheme('sage');
      setCustomTheme(null);
      return;
    }
    try {
      const savedTheme = localStorage.getItem(`snapgram-chat-theme:${user._id}:${username.toLowerCase()}`);
      if (savedTheme?.startsWith('{')) {
        const parsedTheme = JSON.parse(savedTheme);
        if (isGeneratedChatTheme(parsedTheme)) {
          setTheme('custom');
          setCustomTheme(parsedTheme);
          return;
        }
      }
      setTheme(savedTheme || 'sage');
      setCustomTheme(null);
    } catch {
      setTheme('sage');
      setCustomTheme(null);
    }
  }, [user._id, username]);

  useEffect(() => {
    if (groupId) {
      let active = true;
      setThreadLoading(true);
      setError('');
      setActiveUser(null);
      api(`/messages/groups/${encodeURIComponent(groupId)}`)
        .then((data) => {
          if (!active) return;
          setActiveGroup(data.group);
          setMessages(data.messages);
          setConversations((items) => items.map((item) =>
            item.group?._id === data.group._id ? { ...item, unreadCount: 0 } : item
          ));
        })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setThreadLoading(false); });
      return () => { active = false; };
    }
    setActiveGroup(null);
    if (!username) {
      setActiveUser(null);
      setMessages([]);
      setError('');
      return undefined;
    }
    let active = true;
    setThreadLoading(true);
    setError('');
    api(`/messages/${encodeURIComponent(username)}`)
      .then((data) => {
        if (!active) return;
        setActiveGroup(null);
        setActiveUser(data.user);
        setMessages(data.messages);
        setConversations((items) => items.map((item) =>
          item.user.username === data.user.username ? { ...item, unreadCount: 0 } : item
        ));
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setThreadLoading(false); });
    return () => { active = false; };
  }, [username, groupId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!socket) return undefined;
    const onMessage = (message) => {
      const messageGroupId = String(message.group?._id || message.group || '');
      const senderId = String(message.sender?._id || message.sender || '');
      const recipientId = String(message.recipient?._id || message.recipient || '');
      const matchesGroup = Boolean(groupId && messageGroupId === groupId);
      const matchesDirect = Boolean(username && activeUser &&
        (senderId === String(activeUser._id) || recipientId === String(activeUser._id)));
      const incomingRequest = message.requestStatus === 'pending' &&
        recipientId === String(user._id) && senderId !== String(user._id);
      if (incomingRequest && message.sender?._id) {
        setRequests((items) => {
          const current = items.find((item) => item.user._id === message.sender._id);
          return [
            { user: message.sender, lastMessage: message, count: (current?.count || 0) + 1 },
            ...items.filter((item) => item.user._id !== message.sender._id)
          ];
        });
      }
      if (matchesGroup || matchesDirect) {
        setMessages((items) => mergeMessage(items, message));
        if (matchesGroup && senderId !== String(user._id)) {
          api(`/messages/groups/${encodeURIComponent(groupId)}/read`, { method: 'POST' }).catch((requestError) => setError(requestError.message));
        } else if (matchesDirect && senderId !== String(user._id)) {
          api(`/messages/${encodeURIComponent(username)}/read`, { method: 'POST' }).catch((requestError) => setError(requestError.message));
        }
      }

      setConversations((items) => {
        if (incomingRequest) return items;
        if (messageGroupId) {
          const current = items.find((item) => item.group?._id === messageGroupId);
          if (!current) return items;
          return [
            { ...current, lastMessage: message, unreadCount: matchesGroup ? 0 : current.unreadCount + 1 },
            ...items.filter((item) => item !== current)
          ];
        }
        const otherUser = senderId === String(user._id) ? message.recipient : message.sender;
        if (!otherUser?._id) return items;
        const current = items.find((item) => item.user?._id === otherUser._id);
        const next = {
          user: current?.user || otherUser,
          lastMessage: message,
          unreadCount: matchesDirect || senderId === String(user._id) ? 0 : (current?.unreadCount || 0) + 1
        };
        return [next, ...items.filter((item) => item !== current)];
      });
    };
    const onUpdate = (message) => {
      setMessages((items) => items.map((item) => item._id === message._id ? message : item));
      setConversations((items) => items.map((item) =>
        item.lastMessage?._id === message._id ? { ...item, lastMessage: message } : item
      ));
    };
    const onRead = ({ readerId, conversationId, groupId: readGroupId, messageIds, readAt }) => {
      if (readGroupId && activeGroup?._id === readGroupId) {
        const ids = new Set(messageIds || []);
        setMessages((items) => items.map((item) => ids.has(item._id)
          ? { ...item, readBy: [...(item.readBy || []).filter((receipt) => receipt.user?._id !== readerId), { user: { _id: readerId }, readAt }] }
          : item));
      } else if (conversationId && activeUser?._id === conversationId && readerId === String(activeUser._id)) {
        setMessages((items) => items.map((item) => item.sender?._id === String(user._id) ? { ...item, readAt } : item));
      }
    };
    const onRequestAccepted = () => {
      api('/messages/requests').then(({ requests: items }) => setRequests(items)).catch((requestError) => setError(requestError.message));
      api('/messages').then(({ conversations: items }) => setConversations(items)).catch((requestError) => setError(requestError.message));
    };
    socket.on('message:new', onMessage);
    socket.on('message:updated', onUpdate);
    socket.on('message:unsent', onUpdate);
    socket.on('message:read', onRead);
    socket.on('message:request:accepted', onRequestAccepted);
    return () => {
      socket.off('message:new', onMessage);
      socket.off('message:updated', onUpdate);
      socket.off('message:unsent', onUpdate);
      socket.off('message:read', onRead);
      socket.off('message:request:accepted', onRequestAccepted);
    };
  }, [socket, username, groupId, activeUser, activeGroup, user._id]);

  useEffect(() => {
    if (!socket || !activeUser?._id) {
      setOnline(false);
      return undefined;
    }
    const targetId = String(activeUser._id);
    const onPresence = (state) => {
      if (String(state.userId) === targetId) setOnline(Boolean(state.online));
    };
    const onPresenceState = (states) => {
      const state = states.find((item) => String(item.userId) === targetId);
      if (state) setOnline(Boolean(state.online));
    };
    socket.on('presence:update', onPresence);
    socket.on('presence:state', onPresenceState);
    socket.emit('presence:watch', [targetId]);
    return () => {
      socket.emit('presence:unwatch', [targetId]);
      socket.off('presence:update', onPresence);
      socket.off('presence:state', onPresenceState);
    };
  }, [socket, activeUser?._id]);

  const matchingContacts = useMemo(() => {
    const search = query.trim().replace(/^@/, '').toLowerCase();
    if (!search) return [];
    return contacts.filter((contact) =>
      `${contact.username} ${contact.name}`.toLowerCase().includes(search)
    ).slice(0, 8);
  }, [contacts, query]);

  const openConversation = (person) => {
    setQuery('');
    navigate(`/messages/${encodeURIComponent(person.username)}`);
  };

  const toggleMember = (memberId) => setSelectedMembers((members) =>
    members.includes(memberId) ? members.filter((id) => id !== memberId) : [...members, memberId]
  );

  const createGroup = async (event) => {
    event.preventDefault();
    setGroupSaving(true);
    setError('');
    try {
      const { group } = await api('/messages/groups', {
        method: 'POST',
        body: JSON.stringify({ name: groupName, members: selectedMembers })
      });
      setGroupOpen(false);
      setGroupName('');
      setSelectedMembers([]);
      navigate(`/messages/groups/${group._id}`);
      setConversations((items) => [{ group, lastMessage: null, unreadCount: 0 }, ...items]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGroupSaving(false);
    }
  };

  const respondToRequest = async (request, decision) => {
    setError('');
    try {
      await api(`/messages/requests/${encodeURIComponent(request.user.username)}/${decision}`, { method: 'POST' });
      setRequests((items) => items.filter((item) => item.user._id !== request.user._id));
      if (decision === 'accept') {
        await api('/messages').then(({ conversations: items }) => setConversations(items));
        navigate(`/messages/${encodeURIComponent(request.user.username)}`);
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const selectAttachment = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const mediaType = file.type.startsWith('image/') ? 'photo'
      : file.type.startsWith('video/') ? 'video'
        : file.type.startsWith('audio/') ? 'audio' : '';
    if (!mediaType) {
      setError('Choose an image, video, or audio attachment.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('Choose a file that is 20 MB or smaller.');
      return;
    }
    setError('');
    setAttachment({ file, mediaType });
  };

  const toggleReaction = async (message) => {
    try {
      const { message: updated } = await api(`/messages/message/${message._id}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji: '❤️' })
      });
      setMessages((items) => items.map((item) => item._id === updated._id ? updated : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const unsend = async (message) => {
    try {
      const { message: updated } = await api(`/messages/message/${message._id}`, { method: 'DELETE' });
      setMessages((items) => items.map((item) => item._id === updated._id ? updated : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const submitForward = async (event) => {
    event.preventDefault();
    if (!forwardingMessage || !forwardUsername.trim()) return;
    try {
      await api(`/messages/${encodeURIComponent(forwardUsername.trim().replace(/^@/, ''))}/forward/${forwardingMessage._id}`, { method: 'POST' });
      setForwardingMessage(null);
      setForwardUsername('');
      setNotice('Message forwarded.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const chooseTheme = (nextTheme) => {
    setTheme(nextTheme);
    setCustomTheme(null);
    setThemeOpen(false);
    try {
      if (username) localStorage.setItem(`snapgram-chat-theme:${user._id}:${username.toLowerCase()}`, nextTheme);
    } catch {
      setNotice('Theme changed for this session, but browser storage is unavailable.');
    }
  };

  const generateTheme = (event) => {
    event.preventDefault();
    if (!themePrompt.trim()) {
      setNotice('Describe a mood or color palette first.');
      return;
    }
    const generated = generateChatTheme(themePrompt);
    setTheme('custom');
    setCustomTheme(generated);
    setThemeOpen(false);
    setThemePrompt('');
    try {
      if (username) localStorage.setItem(`snapgram-chat-theme:${user._id}:${username.toLowerCase()}`, JSON.stringify(generated));
      setNotice(`${generated.name} is ready for this conversation.`);
    } catch {
      setNotice(`${generated.name} is active for this session, but browser storage is unavailable.`);
    }
  };

  const toggleBlock = async () => {
    if (!activeUser) return;
    setError('');
    setNotice('');
    try {
      const { blocked } = await api(`/messages/${encodeURIComponent(activeUser.username)}/block`, {
        method: activeUser.blockedByMe ? 'DELETE' : 'POST'
      });
      setActiveUser((current) => ({ ...current, blockedByMe: blocked }));
      setActionsOpen(false);
      setNotice(blocked
        ? `@${activeUser.username} is blocked. They can no longer message you.`
        : `@${activeUser.username} has been unblocked.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const submitReport = async (event) => {
    event.preventDefault();
    if (!activeUser) return;
    setError('');
    setNotice('');
    setReporting(true);
    try {
      const result = await api(`/messages/${encodeURIComponent(activeUser.username)}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails })
      });
      setReportOpen(false);
      setActionsOpen(false);
      setReportDetails('');
      setNotice(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setReporting(false);
    }
  };

  const submitMessage = async (event) => {
    event.preventDefault();
    if ((!activeUser && !activeGroup) || (!text.trim() && !attachment)) return;
    setSending(true);
    setError('');
    try {
      let mediaUrl = '';
      if (attachment) {
        const formData = new FormData();
        formData.append('file', attachment.file);
        mediaUrl = (await api('/media', { method: 'POST', body: formData })).url;
      }
      const endpoint = activeGroup
        ? `/messages/groups/${encodeURIComponent(activeGroup._id)}`
        : `/messages/${encodeURIComponent(activeUser.username)}`;
      const { message } = await api(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          text,
          replyTo: replyingTo?._id,
          mediaUrl,
          mediaType: attachment?.mediaType
        })
      });
      setMessages((items) => mergeMessage(items, message));
      setText('');
      setAttachment(null);
      setReplyingTo(null);
      if (activeUser) setConversations((items) => [
        { user: activeUser, lastMessage: message, unreadCount: 0 },
        ...items.filter((item) => item.user?._id !== activeUser._id)
      ]);
      if (activeGroup) setConversations((items) => items.map((item) =>
        item.group?._id === activeGroup._id ? { ...item, lastMessage: message, unreadCount: 0 } : item
      ));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  };

  return <div className="messages-page">
    <header className="page-heading">
      <div><p className="eyebrow">A LITTLE NOTE GOES A LONG WAY</p><h1>Your <em>messages.</em></h1><p>Good conversations make the moments better.</p></div>
      <span className="heading-icon messages-heading-icon"><MessageCircle size={22} /></span>
    </header>
    {error && <Notice>{error}</Notice>}
    {notice && <Notice type="success">{notice}</Notice>}
    <div className={`messages-layout ${activeUser || activeGroup ? 'thread-open' : ''}`}>
      <aside className="messages-inbox">
        <div className="messages-inbox-heading">
          <h2>Inbox</h2><span>{conversations.length}</span>
          <button type="button" className="thread-tool-button" onClick={() => setGroupOpen(true)} aria-label="Create group conversation" title="New group"><Users size={16} /></button>
        </div>
        <form className="message-search" onSubmit={(event) => {
          event.preventDefault();
          if (matchingContacts[0]) openConversation(matchingContacts[0]);
        }}>
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find someone to message" aria-label="Find someone to message" />
          <button type="submit" aria-label="Open first matching person" disabled={!matchingContacts.length}><ArrowUpRight size={15} /></button>
        </form>
        <button className="message-request-toggle" type="button" onClick={() => setRequestPanel((open) => !open)} aria-expanded={requestPanel}>
          Message requests <span>{requests.length}</span>
        </button>
        {requestPanel && <div className="message-request-list">
          {requests.length ? requests.map((request) => <div className="message-request" key={request.user._id}>
            <Avatar user={request.user} size="xs" />
            <span><b>{request.user.name}</b><small>{request.lastMessage.text}</small></span>
            <button type="button" onClick={() => respondToRequest(request, 'accept')}>Accept</button>
            <button type="button" onClick={() => respondToRequest(request, 'reject')}>Delete</button>
          </div>) : <p className="message-list-note">No message requests.</p>}
        </div>}
        {matchingContacts.length > 0 && <div className="message-suggestions">
          <span>START A CONVERSATION</span>
          {matchingContacts.map((person) => <button key={person._id} onClick={() => openConversation(person)}>
            <Avatar user={person} size="xs" /><span><b>{person.name}</b><small>@{person.username}</small></span>
          </button>)}
        </div>}
        <div className="message-conversation-list">
          {loading
            ? <p className="message-list-note">Loading conversations...</p>
            : conversations.length
              ? conversations.map((conversation) => {
                const isGroup = Boolean(conversation.group);
                const person = conversation.user;
                const conversationId = isGroup ? conversation.group._id : person?._id;
                const conversationPath = isGroup
                  ? `/messages/groups/${conversation.group._id}`
                  : `/messages/${encodeURIComponent(person.username)}`;
                const senderId = conversation.lastMessage?.sender?._id || conversation.lastMessage?.sender;
                return <NavLink
                key={conversationId}
                to={conversationPath}
                className={({ isActive }) => `conversation-link ${isActive ? 'active' : ''}`}
              >
                {isGroup ? <span className="conversation-group-avatar"><Users size={17} /></span> : <Avatar user={person} size="md" />}
                <span className="conversation-copy">
                  <b>{isGroup ? conversation.group.name : person.name}</b>
                  <small>{conversation.lastMessage
                    ? `${String(senderId) === String(user._id) ? 'You: ' : ''}${conversation.lastMessage.text}`
                    : 'Start a conversation'}</small>
                </span>
                {conversation.unreadCount > 0 && <i className="unread-dot" aria-label={`${conversation.unreadCount} unread messages`} />}
              </NavLink>;
              })
              : <p className="message-list-note">No conversations yet. Search for someone above to say hello.</p>}
        </div>
      </aside>

      <section className={`messages-thread chat-theme-${theme}`} style={theme === 'custom' && customTheme ? {
        '--chat-surface': customTheme.surface,
        '--chat-incoming': customTheme.incoming,
        '--chat-outgoing': customTheme.outgoing,
        '--chat-line': customTheme.line
      } : undefined}>
        {activeUser || activeGroup ? <>
          <header className="thread-header">
            <Link to="/messages" className="thread-back" aria-label="Back to conversations"><ArrowLeft size={18} /></Link>
            {activeGroup ? <span className="conversation-group-avatar"><Users size={17} /></span> : <Avatar user={activeUser} size="sm" />}
            <span><b>{activeGroup?.name || activeUser?.name}</b><small>{activeGroup ? `${activeGroup.members.length} members` : online && activeUser.showActivityStatus ? 'Online' : `@${activeUser.username}`}</small></span>
            {activeUser && <Link className="thread-profile-link" to={`/profile/${activeUser.username}`} aria-label={`View ${activeUser.name}'s profile`}><ArrowUpRight size={16} /></Link>}
            <button className="thread-tool-button" type="button" onClick={() => { setThemeOpen((open) => !open); setActionsOpen(false); }} aria-label="Change chat theme" aria-expanded={themeOpen}><Palette size={17} /></button>
            {activeUser && <button className="thread-tool-button" type="button" onClick={() => { setActionsOpen((open) => !open); setThemeOpen(false); }} aria-label="Conversation options" aria-expanded={actionsOpen}><MoreHorizontal size={19} /></button>}
            {themeOpen && <div className="chat-theme-menu" role="group" aria-label="Chat themes">
              <b>Chat theme</b>
              {chatThemes.map((item) => <button key={item.id} type="button" className={theme === item.id ? 'selected' : ''} onClick={() => chooseTheme(item.id)} aria-pressed={theme === item.id}>
                <i className={`theme-swatch theme-swatch-${item.id}`} />{item.label}
              </button>)}
              {customTheme && <button type="button" className={theme === 'custom' ? 'selected' : ''} onClick={() => { setTheme('custom'); setThemeOpen(false); }} aria-pressed={theme === 'custom'}>
                <i className="theme-swatch theme-swatch-custom" style={{ background: `linear-gradient(135deg, ${customTheme.outgoing} 50%, ${customTheme.surface} 50%)` }} />{customTheme.name}
              </button>}
              <form className="theme-ai-form" onSubmit={generateTheme}>
                <label htmlFor="chat-theme-prompt">AI THEME STUDIO</label>
                <input id="chat-theme-prompt" value={themePrompt} onChange={(event) => setThemePrompt(event.target.value)} maxLength={80} placeholder="e.g. ocean at sunset, soft lavender, #ff9966" />
                <button type="submit"><Sparkles size={13} /> Generate theme</button>
                <small>Generated on this device from colors and moods.</small>
              </form>
            </div>}
            {actionsOpen && <div className="chat-action-menu">
              <button type="button" onClick={toggleBlock}><Ban size={15} />{activeUser.blockedByMe ? 'Unblock account' : 'Block account'}</button>
              <button type="button" onClick={() => { setReportOpen(true); setActionsOpen(false); }}><Flag size={15} />Report account</button>
            </div>}
          </header>
          <div className="thread-messages">
            {threadLoading
              ? <p className="message-list-note">Opening your conversation...</p>
              : messages.length
                ? messages.map((message) => {
                    const mine = String(message.sender?._id || message.sender) === String(user._id);
                    return <div key={message._id} className={`chat-message ${mine ? 'mine' : ''} ${message.unsent ? 'unsent' : ''}`}>
                      {activeGroup && !mine && <small className="chat-sender-name">{message.sender?.name}</small>}
                      {message.forwardedFrom && <small className="chat-message-note"><Forward size={11} /> Forwarded</small>}
                      {message.replyTo && <small className="chat-reply-preview">{message.replyTo.sender?.name}: {message.replyTo.text}</small>}
                      {message.mediaUrl && <div className="chat-media">
                        {message.mediaType === 'photo' ? <img src={message.mediaUrl} alt="Shared attachment" />
                          : message.mediaType === 'video' ? <video src={message.mediaUrl} controls />
                            : message.mediaType === 'audio' ? <audio src={message.mediaUrl} controls />
                              : <a href={message.mediaUrl} target="_blank" rel="noreferrer">Open attachment</a>}
                      </div>}
                      <p>{message.text}</p>
                      {message.reactions?.length > 0 && <div className="chat-reaction-list">{message.reactions.map((reaction) => <span key={reaction.user?._id || reaction.user}>{reaction.emoji}</span>)}</div>}
                      <time>{messageTime(message.createdAt)}</time>
                      {message.requestStatus === 'pending' && <small className="chat-message-note">Message request</small>}
                      <div className="chat-message-actions">
                        {!message.unsent && <button type="button" onClick={() => setReplyingTo(message)} aria-label="Reply to message">Reply</button>}
                        {!message.unsent && <button type="button" onClick={() => toggleReaction(message)} aria-label="React with a heart">♥</button>}
                        {!message.unsent && <button type="button" onClick={() => { setForwardingMessage(message); setForwardUsername(''); }} aria-label="Forward message"><Forward size={12} /></button>}
                        {mine && !message.unsent && <button type="button" onClick={() => unsend(message)} aria-label="Unsend message">Unsend</button>}
                        {mine && (message.readAt || message.readBy?.length > 0) && <small>Seen</small>}
                      </div>
                  </div>;
                })
                  : <div className="thread-first-note"><span>✦</span><p>{activeGroup ? 'This is the start of your group conversation.' : `This is the start of your conversation with ${activeUser?.name.split(' ')[0]}.`}</p></div>}
            <div ref={bottomRef} />
          </div>
          {forwardingMessage && <form className="message-forward-form" onSubmit={submitForward}>
            <label htmlFor="forward-username">Forward to username</label>
            <input id="forward-username" value={forwardUsername} onChange={(event) => setForwardUsername(event.target.value)} placeholder="@username" />
            <button type="submit"><Forward size={14} /> Send</button>
            <button type="button" onClick={() => setForwardingMessage(null)}>Cancel</button>
          </form>}
          {activeUser?.blockedByMe
            ? <div className="chat-blocked-note"><Ban size={15} /> You blocked this account. <button type="button" onClick={toggleBlock}>Unblock</button></div>
            : activeUser?.blockedMe
              ? <div className="chat-blocked-note"><Ban size={15} /> You can’t reply to this conversation.</div>
              : <form className="thread-composer" onSubmit={submitMessage}>
                  <input ref={fileInputRef} type="file" accept="image/*,video/*,audio/*" hidden onChange={selectAttachment} />
                  <button type="button" className="thread-attach-button" onClick={() => fileInputRef.current?.click()} aria-label="Attach media"><ImagePlus size={17} /></button>
                  <div className="thread-composer-content">
                    {replyingTo && <div className="thread-replying">Replying to {replyingTo.sender?.name || 'message'}: {replyingTo.text}<button type="button" onClick={() => setReplyingTo(null)} aria-label="Cancel reply"><X size={12} /></button></div>}
                    {attachment && <div className="thread-attachment-name">{attachment.file.name}<button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment"><X size={12} /></button></div>}
                    <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Write a little hello..." maxLength={2000} aria-label="Write a message" />
                  </div>
                  <button type="submit" disabled={(!text.trim() && !attachment) || sending} aria-label="Send message">{sending ? <span className="spinner" /> : <Send size={18} />}</button>
              </form>}
        </> : <div className="messages-empty">
          <span><MessageCircle size={24} /></span>
          <h2>Make a little connection.</h2>
          <p>Choose a conversation or find someone new to send a message.</p>
          {contacts.slice(0, 4).map((person) => <button key={person._id} onClick={() => openConversation(person)}>
            <Avatar user={person} size="sm" /><span>{person.name}<small>@{person.username}</small></span><ArrowUpRight size={14} />
          </button>)}
        </div>}
      </section>
    </div>
    {groupOpen && <div className="modal-backdrop" onClick={() => setGroupOpen(false)}>
      <section className="modal-card message-group-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header"><h2>Start a group</h2><button className="icon-button" type="button" onClick={() => setGroupOpen(false)} aria-label="Close group form"><X size={19} /></button></div>
        <form className="form-stack" onSubmit={createGroup}>
          <label>Group name<input value={groupName} onChange={(event) => setGroupName(event.target.value)} maxLength={60} required /></label>
          <div className="group-member-picker"><b>Choose at least two people</b>
            {contacts.map((person) => <label key={person._id}>
              <input type="checkbox" checked={selectedMembers.includes(person._id)} onChange={() => toggleMember(person._id)} />
              <Avatar user={person} size="xs" /><span>{person.name}<small>@{person.username}</small></span>
            </label>)}
          </div>
          <button className="button button-dark" type="submit" disabled={groupSaving || selectedMembers.length < 2}>{groupSaving ? 'Creating group...' : 'Create group'} <Users size={14} /></button>
        </form>
      </section>
    </div>}
    {reportOpen && <div className="modal-backdrop" onClick={() => setReportOpen(false)}>
      <section className="modal-card chat-report-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header"><h2>Report @{activeUser?.username}</h2><button className="icon-button" type="button" onClick={() => setReportOpen(false)} aria-label="Close report form"><X size={19} /></button></div>
        <p>Reports are reviewed by the Snapgram team. Choose the closest reason and add context if helpful.</p>
        <form className="form-stack" onSubmit={submitReport}>
          <label>Reason<select value={reportReason} onChange={(event) => setReportReason(event.target.value)}>{reportReasons.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
          <label>More details (optional)<textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={500} rows={4} placeholder="Share any context that may help our review." /></label>
          <button className="button button-dark" type="submit" disabled={reporting}>{reporting ? 'Sending report...' : 'Submit report'} <Flag size={14} /></button>
        </form>
      </section>
    </div>}
  </div>;
}
