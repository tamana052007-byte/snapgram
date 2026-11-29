import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Check, ChevronRight, LockKeyhole, Save, Search, Settings as SettingsIcon, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Notice from '../components/ui/Notice.jsx';

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const [profile, setProfile] = useState({
    name: user.name || '',
    bio: user.bio || '',
    avatar: user.avatar || '',
    website: user.website || '',
    isPrivate: Boolean(user.isPrivate),
    showActivityStatus: user.showActivityStatus !== false,
    allowMessageRequests: user.allowMessageRequests !== false,
    allowTagging: user.allowTagging !== false,
    allowMentions: user.allowMentions !== false,
    allowSharing: user.allowSharing !== false,
    hideLikeCounts: Boolean(user.hideLikeCounts),
    hideViewCounts: Boolean(user.hideViewCounts),
    commentsEnabled: user.commentsEnabled !== false,
    sensitiveContentFilter: user.sensitiveContentFilter || 'standard',
    theme: user.theme || 'light',
    notificationPreferences: {
      likes: user.notificationPreferences?.likes !== false,
      comments: user.notificationPreferences?.comments !== false,
      follows: user.notificationPreferences?.follows !== false,
      mentions: user.notificationPreferences?.mentions !== false,
      stories: user.notificationPreferences?.stories !== false,
      messages: user.notificationPreferences?.messages !== false
    }
  });
  const [following, setFollowing] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [followRequests, setFollowRequests] = useState([]);
  const [accountLists, setAccountLists] = useState({ blocked: [], restricted: [], muted: [], favorites: [] });
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [hiddenStoryIds, setHiddenStoryIds] = useState(new Set());
  const [search, setSearch] = useState('');
  const [hiddenSearch, setHiddenSearch] = useState('');
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingFriends, setSavingFriends] = useState(false);
  const [savingHiddenStories, setSavingHiddenStories] = useState(false);
  const [savingAccountList, setSavingAccountList] = useState('');
  const [respondingTo, setRespondingTo] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api(`/users/${encodeURIComponent(user.username)}/following`),
      api(`/users/${encodeURIComponent(user.username)}/followers`),
      api('/users/me/close-friends'),
      api('/users/me/hidden-stories'),
      api('/follows/requests'),
      api('/follows/lists/blocked'),
      api('/follows/lists/restricted'),
      api('/follows/lists/muted'),
      api('/follows/lists/favorites')
    ])
      .then(([followingData, followersData, closeFriendsData, hiddenStoriesData, requestsData, blockedData, restrictedData, mutedData, favoriteData]) => {
        if (!active) return;
        setFollowing(followingData.users);
        setFollowers(followersData.users);
        setSelectedIds(new Set(closeFriendsData.users.map((person) => person._id)));
        setHiddenStoryIds(new Set(hiddenStoriesData.users.map((person) => person._id)));
        setFollowRequests(requestsData.users);
        setAccountLists({
          blocked: blockedData.users,
          restricted: restrictedData.users,
          muted: mutedData.users,
          favorites: favoriteData.users
        });
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoadingFriends(false); });
    return () => { active = false; };
  }, [user.username]);

  const matchingFollowing = useMemo(() => {
    const term = search.trim().replace(/^@/, '').toLowerCase();
    if (!term) return following;
    return following.filter((person) =>
      `${person.username} ${person.name}`.toLowerCase().includes(term)
    );
  }, [following, search]);
  const matchingFollowers = useMemo(() => {
    const term = hiddenSearch.trim().replace(/^@/, '').toLowerCase();
    if (!term) return followers;
    return followers.filter((person) => `${person.username} ${person.name}`.toLowerCase().includes(term));
  }, [followers, hiddenSearch]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSavingProfile(true);
    try {
      const { user: updatedUser } = await api('/users/me', {
        method: 'PATCH',
        body: JSON.stringify(profile)
      });
      setUser(updatedUser);
      setProfile({
        name: updatedUser.name || '',
        bio: updatedUser.bio || '',
        avatar: updatedUser.avatar || '',
        website: updatedUser.website || '',
        isPrivate: Boolean(updatedUser.isPrivate),
        showActivityStatus: updatedUser.showActivityStatus !== false,
        allowMessageRequests: updatedUser.allowMessageRequests !== false,
        allowTagging: updatedUser.allowTagging !== false,
        allowMentions: updatedUser.allowMentions !== false,
        allowSharing: updatedUser.allowSharing !== false,
        hideLikeCounts: Boolean(updatedUser.hideLikeCounts),
        hideViewCounts: Boolean(updatedUser.hideViewCounts),
        commentsEnabled: updatedUser.commentsEnabled !== false,
        sensitiveContentFilter: updatedUser.sensitiveContentFilter || 'standard',
        theme: updatedUser.theme || 'light',
        notificationPreferences: {
          likes: updatedUser.notificationPreferences?.likes !== false,
          comments: updatedUser.notificationPreferences?.comments !== false,
          follows: updatedUser.notificationPreferences?.follows !== false,
          mentions: updatedUser.notificationPreferences?.mentions !== false,
          stories: updatedUser.notificationPreferences?.stories !== false,
          messages: updatedUser.notificationPreferences?.messages !== false
        }
      });
      setSuccess('Your profile settings have been saved.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleCloseFriend = (id) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSuccess('');
  };

  const saveCloseFriends = async () => {
    setError('');
    setSuccess('');
    setSavingFriends(true);
    try {
      await api('/users/me/close-friends', {
        method: 'PUT',
        body: JSON.stringify({ userIds: [...selectedIds] })
      });
      setSuccess('Your Close Friends list has been updated.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingFriends(false);
    }
  };

  const toggleHiddenStoryUser = (id) => {
    setHiddenStoryIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSuccess('');
  };

  const saveHiddenStoryUsers = async () => {
    setError('');
    setSuccess('');
    setSavingHiddenStories(true);
    try {
      await api('/users/me/hidden-stories', {
        method: 'PUT',
        body: JSON.stringify({ userIds: [...hiddenStoryIds] })
      });
      setSuccess('Your hidden story audience has been updated.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingHiddenStories(false);
    }
  };

  const respondToRequest = async (personId, decision) => {
    setError('');
    setSuccess('');
    setRespondingTo(personId);
    try {
      await api(`/follows/requests/${personId}/${decision}`, { method: 'POST' });
      setFollowRequests((items) => items.filter((person) => person._id !== personId));
      setSuccess(decision === 'approve' ? 'Follow request approved.' : 'Follow request declined.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRespondingTo('');
    }
  };

  const removeFromAccountList = async (kind, person) => {
    setError('');
    setSuccess('');
    setSavingAccountList(`${kind}:${person._id}`);
    try {
      if (kind === 'blocked') {
        await api(`/messages/${encodeURIComponent(person.username)}/block`, { method: 'DELETE' });
      } else {
        const route = kind === 'favorites' ? 'favorite' : kind;
        await api(`/follows/${person._id}/${route}`, { method: 'POST' });
      }
      setAccountLists((current) => ({
        ...current,
        [kind]: current[kind].filter((item) => item._id !== person._id)
      }));
      setSuccess(`@${person.username} was removed from your ${kind} list.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingAccountList('');
    }
  };

  const deactivateAccount = async () => {
    if (!window.confirm('Temporarily deactivate your account? You can reactivate it by signing in again.')) return;
    try {
      await api('/auth/account/status', { method: 'POST', body: JSON.stringify({ reactivate: false }) });
      await logout();
      window.location.href = '/login';
    } catch (requestError) { setError(requestError.message); }
  };

  return <div className="settings-page">
    <header className="page-heading settings-heading">
      <div>
        <p className="eyebrow">YOUR SPACE, YOUR WAY</p>
        <h1>Account <em>settings.</em></h1>
        <p>Update your profile and decide which followers can see your stories.</p>
      </div>
      <span className="heading-icon settings-heading-icon"><SettingsIcon size={22} /></span>
    </header>

    {error && <Notice>{error}</Notice>}
    {success && <Notice type="success">{success}</Notice>}

    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections">
        <a href="#account-settings"><UserRound size={16} /> Account</a>
        <a href="#privacy-settings"><LockKeyhole size={16} /> Privacy</a>
        <a href="#legal-settings"><ShieldCheck size={16} /> Legal</a>
      </nav>

      <div className="settings-sections">
        <section className="settings-card" id="account-settings">
          <div className="settings-card-heading">
            <span className="settings-section-icon"><UserRound size={17} /></span>
            <div><h2>Profile information</h2><p>Choose how people see you around Snapgram.</p></div>
          </div>
          <div className="settings-account-summary">
            <Avatar user={{ ...user, ...profile }} size="lg" />
            <span><b>@{user.username}</b><small>Your username and email are account identifiers.</small></span>
          </div>
          <form className="form-stack settings-profile-form" onSubmit={saveProfile}>
            <label>
              Name
              <input value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} maxLength={60} required />
            </label>
            <label>
              Profile photo URL
              <input type="url" value={profile.avatar} onChange={(event) => setProfile({ ...profile, avatar: event.target.value })} placeholder="https://..." />
            </label>
            <label>
              Website
              <input type="url" value={profile.website} onChange={(event) => setProfile({ ...profile, website: event.target.value })} maxLength={2048} placeholder="https://your-site.example" />
            </label>
            <label>
              Bio
              <textarea value={profile.bio} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} maxLength={160} rows={3} />
              <small className="settings-character-count">{profile.bio.length}/160</small>
            </label>
            <div className="settings-readonly">
              <span><small>USERNAME</small><b>@{user.username}</b></span>
              <span><small>EMAIL ADDRESS</small><b>{user.email}</b></span>
            </div>
            <button className="button button-dark settings-save" type="submit" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save profile'} <Save size={15} />
            </button>
          </form>
        </section>

        <section className="settings-card" id="follow-requests">
          <div className="settings-card-heading">
            <span className="settings-section-icon"><UserRound size={17} /></span>
            <div><h2>Follow requests</h2><p>Review people who want to follow your private account.</p></div>
          </div>
          {loadingFriends
            ? <p className="settings-list-note">Loading follow requests...</p>
            : followRequests.length
              ? <div className="settings-follow-requests">
                {followRequests.map((person) => <div className="settings-follow-request" key={person._id}>
                  <Link to={`/profile/${encodeURIComponent(person.username)}`} className="settings-follow-request-person">
                    <Avatar user={person} size="sm" />
                    <span><b>{person.name}</b><small>@{person.username}</small></span>
                  </Link>
                  <div className="settings-follow-request-actions">
                    <button type="button" className="button button-dark compact-button" disabled={respondingTo === person._id} onClick={() => respondToRequest(person._id, 'approve')}>Approve</button>
                    <button type="button" className="button button-light compact-button" disabled={respondingTo === person._id} onClick={() => respondToRequest(person._id, 'deny')}>Decline</button>
                  </div>
                </div>)}
              </div>
              : <p className="settings-list-note">You don’t have any pending follow requests.</p>}
        </section>

        <section className="settings-card" id="privacy-settings">
          <div className="settings-card-heading">
            <span className="settings-section-icon settings-lock-icon"><LockKeyhole size={17} /></span>
            <div><h2>Close Friends</h2><p>Only selected people can view stories you share with this audience.</p></div>
          </div>
          <label className="settings-private-toggle">
            <span><b>Private account</b><small>Only approved followers can see your posts and profile activity.</small></span>
            <input
              type="checkbox"
              checked={profile.isPrivate}
              onChange={(event) => setProfile({ ...profile, isPrivate: event.target.checked })}
              aria-label="Private account"
            />
          </label>
          <div className="settings-toggle-grid">
            {[
              ['showActivityStatus', 'Activity status'],
              ['allowMessageRequests', 'Message requests'],
              ['allowTagging', 'Allow people to tag you'],
              ['allowMentions', 'Allow mentions'],
              ['allowSharing', 'Allow post sharing'],
              ['hideLikeCounts', 'Hide like counts'],
              ['hideViewCounts', 'Hide view counts'],
              ['commentsEnabled', 'Allow comments']
            ].map(([field, label]) => <label className="settings-private-toggle" key={field}>
              <span><b>{label}</b></span>
              <input type="checkbox" checked={Boolean(profile[field])} onChange={(event) => setProfile({ ...profile, [field]: event.target.checked })} />
            </label>)}
            <label className="settings-content-filter">
              <span><b>Sensitive content</b><small>Choose how much may be shown in discovery.</small></span>
              <select value={profile.sensitiveContentFilter} onChange={(event) => setProfile({ ...profile, sensitiveContentFilter: event.target.value })}>
                <option value="less">Less</option>
                <option value="standard">Standard</option>
                <option value="more">More</option>
              </select>
            </label>
          </div>
          <div className="settings-account-preferences">
            <label className="settings-private-toggle">
              <span><b>Dark mode</b><small>Use a darker appearance across Snapgram.</small></span>
              <input type="checkbox" checked={profile.theme === 'dark'} onChange={(event) => setProfile({ ...profile, theme: event.target.checked ? 'dark' : 'light' })} />
            </label>
            <div className="settings-notification-preferences">
              <h3>Notification preferences</h3>
              {[
                ['likes', 'Likes and reposts'],
                ['comments', 'Comments'],
                ['follows', 'Follows and follow requests'],
                ['mentions', 'Mentions'],
                ['stories', 'Story interactions'],
                ['messages', 'Messages']
              ].map(([field, label]) => <label className="settings-private-toggle" key={field}>
                <span><b>{label}</b></span>
                <input type="checkbox" checked={profile.notificationPreferences[field]} onChange={(event) => setProfile({
                  ...profile,
                  notificationPreferences: { ...profile.notificationPreferences, [field]: event.target.checked }
                })} />
              </label>)}
            </div>
          </div>
          <button className="button button-dark settings-save" type="button" onClick={saveProfile} disabled={savingProfile}>
            {savingProfile ? 'Saving...' : 'Save privacy & preferences'} <Save size={15} />
          </button>
          <div className="settings-private-note"><LockKeyhole size={15} /><span>Close Friends stories are limited to the people you select here.</span></div>
          <label className="settings-search">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people you follow" />
          </label>
          <div className="settings-friend-list">
            {loadingFriends
              ? <p className="settings-list-note">Loading the people you follow...</p>
              : matchingFollowing.length
                ? matchingFollowing.map((person) => {
                  const selected = selectedIds.has(person._id);
                  return <button
                    className="settings-friend"
                    key={person._id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleCloseFriend(person._id)}
                  >
                    <Avatar user={person} size="sm" />
                    <span><b>{person.name}</b><small>@{person.username}</small></span>
                    <span className={`settings-check ${selected ? 'selected' : ''}`}>{selected && <Check size={14} />}</span>
                  </button>;
                })
                : <p className="settings-list-note">{following.length ? 'No followed accounts match your search.' : <>Follow people to add them to Close Friends. <Link to="/explore">Explore Snapgram <ArrowUpRight size={13} /></Link></>}</p>}
          </div>
          {!loadingFriends && following.length > 0 && <div className="settings-friends-footer">
            <span>{selectedIds.size} selected</span>
            <button className="button button-dark" type="button" onClick={saveCloseFriends} disabled={savingFriends}>
              {savingFriends ? 'Saving...' : 'Save Close Friends'} <Check size={15} />
            </button>
          </div>}
          <div className="settings-story-privacy">
            <div className="settings-card-heading">
              <span className="settings-section-icon settings-lock-icon"><LockKeyhole size={17} /></span>
              <div><h2>Hide story from</h2><p>Selected followers won’t see your active stories or highlights.</p></div>
            </div>
            <label className="settings-search">
              <Search size={16} />
              <input value={hiddenSearch} onChange={(event) => setHiddenSearch(event.target.value)} placeholder="Search your followers" />
            </label>
            <div className="settings-friend-list">
              {loadingFriends
                ? <p className="settings-list-note">Loading your followers...</p>
                : matchingFollowers.length
                  ? matchingFollowers.map((person) => {
                    const selected = hiddenStoryIds.has(person._id);
                    return <button className="settings-friend" key={person._id} type="button" aria-pressed={selected} onClick={() => toggleHiddenStoryUser(person._id)}>
                      <Avatar user={person} size="sm" />
                      <span><b>{person.name}</b><small>@{person.username}</small></span>
                      <span className={`settings-check ${selected ? 'selected' : ''}`}>{selected && <Check size={14} />}</span>
                    </button>;
                  })
                  : <p className="settings-list-note">{followers.length ? 'No followers match your search.' : 'Your followers will appear here.'}</p>}
            </div>
            {!loadingFriends && followers.length > 0 && <div className="settings-friends-footer">
              <span>{hiddenStoryIds.size} hidden</span>
              <button className="button button-dark" type="button" onClick={saveHiddenStoryUsers} disabled={savingHiddenStories}>
                {savingHiddenStories ? 'Saving...' : 'Save audience'} <Check size={15} />
              </button>
            </div>}
          </div>
          <div className="settings-managed-lists">
            <div className="settings-card-heading">
              <span className="settings-section-icon settings-lock-icon"><LockKeyhole size={17} /></span>
              <div><h2>Manage account lists</h2><p>Unblock, unrestrict, or unmute accounts you’ve added.</p></div>
            </div>
            {[
              ['blocked', 'Blocked accounts'],
              ['restricted', 'Restricted accounts'],
              ['muted', 'Muted accounts'],
              ['favorites', 'Favorites']
            ].map(([kind, label]) => <section className="settings-managed-list" key={kind}>
              <h3>{label} <span>{accountLists[kind].length}</span></h3>
              {accountLists[kind].length
                ? accountLists[kind].map((person) => <div className="settings-managed-person" key={person._id}>
                  <Link to={`/profile/${encodeURIComponent(person.username)}`}><Avatar user={person} size="xs" /><span>@{person.username}</span></Link>
                  <button type="button" className="button button-light compact-button" disabled={savingAccountList === `${kind}:${person._id}`} onClick={() => removeFromAccountList(kind, person)}>
                    {savingAccountList === `${kind}:${person._id}` ? 'Saving...' : kind === 'blocked' ? 'Unblock' : 'Remove'}
                  </button>
                </div>)
                : <p className="settings-list-note">No accounts in this list.</p>}
            </section>)}
          </div>
          <div className="settings-deactivate">
            <span><b>Temporarily deactivate account</b><small>Your profile and posts will be hidden until you sign in again.</small></span>
            <button className="button button-light" type="button" onClick={deactivateAccount}>Deactivate</button>
          </div>
        </section>

        <section className="settings-card settings-legal-card" id="legal-settings">
          <div className="settings-card-heading">
            <span className="settings-section-icon settings-shield-icon"><ShieldCheck size={17} /></span>
            <div><h2>Privacy &amp; information</h2><p>Learn what Snapgram stores and how your information is used.</p></div>
          </div>
          <Link className="settings-policy-link" to="/privacy">
            <span><b>Privacy policy</b><small>Data, stories, messages, and your choices</small></span>
            <ChevronRight size={18} />
          </Link>
        </section>
      </div>
    </div>
  </div>;
}
