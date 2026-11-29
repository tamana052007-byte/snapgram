import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AtSign, Heart, MessageCircle, Repeat2, UserPlus, Users } from 'lucide-react';
import { api } from '../api.js';
import Avatar from '../components/ui/Avatar.jsx';
import Notice from '../components/ui/Notice.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const labels = {
  follow: 'started following you',
  follow_request: 'requested to follow you',
  like: 'liked your post',
  comment: 'commented on your post',
  comment_like: 'liked your comment',
  repost: 'reposted your moment',
  mention: 'mentioned you',
  story_reaction: 'reacted to your story',
  story_reply: 'replied to your story',
  story_vote: 'voted on your story',
  message: 'sent you a message',
  message_request: 'sent you a message request'
};
const icons = {
  follow: UserPlus, follow_request: UserPlus, like: Heart, comment: MessageCircle,
  comment_like: Heart, repost: Repeat2, mention: AtSign,
  story_reaction: Heart, story_reply: MessageCircle, story_vote: Users,
  message: MessageCircle, message_request: MessageCircle
};

export default function Notifications() {
  const { socket } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/notifications')
      .then(({ notifications: items }) => setNotifications(items))
      .catch((requestError) => setError(requestError.message));
  }, []);
  useEffect(() => {
    if (!socket) return undefined;
    const addNotification = (item) => setNotifications((items) => [
      item,
      ...items.filter((current) => current._id !== item._id)
    ]);
    socket.on('notification:new', addNotification);
    return () => socket.off('notification:new', addNotification);
  }, [socket]);

  const markRead = async () => {
    setError('');
    try {
      await api('/notifications/read', { method: 'POST' });
      setNotifications((items) => items.map((item) => ({ ...item, read: true })));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return <div className="explore-page">
    <header className="page-heading"><div><p className="eyebrow">YOUR ACTIVITY</p><h1>Notifications.</h1></div><button className="button button-light" onClick={markRead}>Mark all read</button></header>
    {error && <Notice>{error}</Notice>}
    <div className="notification-list">
      {notifications.map((item) => {
        const Icon = icons[item.type] || Heart;
        const targetUrl = item.targetUrl || `/profile/${item.actor.username}`;
        return <Link className={`notification-item ${item.read ? '' : 'unread'}`} key={item._id} to={targetUrl}>
          <Avatar user={item.actor} size="sm" />
          <span><b>{item.actor.name}</b> @{item.actor.username} {labels[item.type] || 'interacted with you'}<small>{new Date(item.createdAt).toLocaleString()}</small></span>
          <Icon size={17} />
        </Link>;
      })}
      {!notifications.length && <p className="empty-note">No activity yet.</p>}
    </div>
  </div>;
}
