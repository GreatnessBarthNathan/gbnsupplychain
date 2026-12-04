import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { disablePushNotifications, enablePushNotifications } from '../pushNotifications';

export default function Settings() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [clearingNotifications, setClearingNotifications] = useState(false);
  const notificationsRequest = useRef(0);
  const [notificationsError, setNotificationsError] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState('');
  const [pushMessage, setPushMessage] = useState('');
  const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!pushSupported) return undefined;
    let mounted = true;
    navigator.serviceWorker.getRegistration().then((registration) => (
      registration ? registration.pushManager.getSubscription() : null
    )).then((subscription) => {
      if (mounted) setPushEnabled(Boolean(subscription));
    }).catch((error) => {
      if (mounted) setPushError(error.message);
    });
    return () => { mounted = false; };
  }, [pushSupported]);

  useEffect(() => {
    let mounted = true;
    async function loadNotifications() {
      const request = ++notificationsRequest.current;
      try {
        const items = await api('/notifications');
        if (mounted && request === notificationsRequest.current) {
          setNotifications(items);
          setNotificationsError('');
        }
      } catch (error) {
        if (mounted && request === notificationsRequest.current) setNotificationsError(error.message);
      } finally {
        if (mounted && request === notificationsRequest.current) setLoadingNotifications(false);
      }
    }

    loadNotifications();
    const interval = window.setInterval(loadNotifications, 30000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  async function toggleDevicePush() {
    setPushBusy(true);
    setPushError('');
    setPushMessage('');
    try {
      if (pushEnabled) {
        await disablePushNotifications();
        setPushEnabled(false);
        setPushMessage('Push notifications are off for this device.');
      } else {
        await enablePushNotifications();
        setPushEnabled(true);
        setPushMessage('Push notifications are on for this device.');
      }
    } catch (error) {
      setPushError(error.message);
    } finally {
      setPushBusy(false);
    }
  }

  async function sendTestPush() {
    setPushBusy(true);
    setPushError('');
    setPushMessage('');
    try {
      const result = await api('/push/test', { method: 'POST' });
      setPushMessage(result.message);
    } catch (error) {
      setPushError(error.message);
    } finally {
      setPushBusy(false);
    }
  }

  async function createInviteLink() {
    setInviteBusy(true);
    setInviteError('');
    setInviteMessage('');
    try {
      const result = await api('/auth/invite', { method: 'POST' });
      setInviteLink(result.inviteUrl);
      try {
        await navigator.clipboard.writeText(result.inviteUrl);
        setInviteMessage('Invite link copied to clipboard. Share it with the person you want to grant access.');
      } catch {
        setInviteMessage('Invite link created, but could not be copied. Copy the link below to share it.');
      }
    } catch (error) {
      setInviteError(error.message);
    } finally {
      setInviteBusy(false);
    }
  }

  async function copyInviteLink() {
    setInviteError('');
    setInviteMessage('');
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteMessage('Invite link copied to clipboard.');
    } catch {
      setInviteError('Could not copy the invite link. Copy it manually instead.');
    }
  }

  async function clearNotifications() {
    if (!window.confirm('Delete all previous notifications? This cannot be undone.')) return;
    notificationsRequest.current += 1;
    setClearingNotifications(true);
    setNotificationsError('');
    try {
      await api('/notifications', { method: 'DELETE' });
      notificationsRequest.current += 1;
      setNotifications([]);
    } catch (error) {
      setNotificationsError(error.message);
    } finally {
      setClearingNotifications(false);
    }
  }

  return (
    <div className="page-content settings-page">
      {isAdmin && (
        <section className="settings-card">
          <div className="section-heading">
            <div><p className="eyebrow">TEAM ACCESS</p><h2>Invite a team member</h2></div>
          </div>
          <p className="subtle-copy">Create a secure invite link to give someone access to your workspace.</p>
          <button className="button primary" type="button" disabled={inviteBusy} onClick={createInviteLink}>
            {inviteBusy ? 'Creating link…' : 'Create invite link'}
          </button>
          {inviteLink && (
            <div className="settings-invite-link">
              <input aria-label="Invite link" readOnly value={inviteLink} />
              <button className="button secondary" type="button" onClick={copyInviteLink}>Copy link</button>
            </div>
          )}
          {inviteError && <p className="settings-error" role="alert">{inviteError}</p>}
          {inviteMessage && <p className="settings-message" role="status">{inviteMessage}</p>}
        </section>
      )}

      <section className="settings-card">
        <div className="section-heading">
          <div><p className="eyebrow">DEVICE ALERTS</p><h2>Push notifications</h2></div>
        </div>
        <p className="subtle-copy">Choose whether this device can receive alerts about new orders and updates.</p>
        {pushSupported ? (
          <>
            <div className="settings-action-row">
              <span>{pushEnabled ? 'Enabled on this device' : 'Disabled on this device'}</span>
              <button className={`button ${pushEnabled ? 'secondary' : 'primary'}`} type="button" disabled={pushBusy} onClick={toggleDevicePush}>
                {pushBusy ? 'Updating…' : pushEnabled ? 'Disable notifications' : 'Enable notifications'}
              </button>
            </div>
            {pushEnabled && <button className="button secondary" type="button" disabled={pushBusy} onClick={sendTestPush}>{pushBusy ? 'Sending…' : 'Send test notification'}</button>}
          </>
        ) : <p className="settings-message">Push notifications are not supported by this browser.</p>}
        {pushError && <p className="settings-error" role="alert">{pushError}</p>}
        {pushMessage && <p className="settings-message" role="status">{pushMessage}</p>}
      </section>

      <section className="settings-card">
        <div className="section-heading">
          <div><p className="eyebrow">ACTIVITY</p><h2>Recent notifications</h2></div>
          {notifications.length > 0 && (
            <button className="button secondary" type="button" disabled={clearingNotifications} onClick={clearNotifications}>
              {clearingNotifications ? 'Clearing…' : 'Clear all'}
            </button>
          )}
        </div>
        {notificationsError && <p className="settings-error" role="alert">{notificationsError}</p>}
        {loadingNotifications ? <p className="subtle-copy">Loading notifications…</p> : notifications.length === 0 ? (
          <p className="subtle-copy">You’re all caught up.</p>
        ) : (
          <div className="settings-notification-list">
            {notifications.map((item) => (
              <article className="settings-notification" key={item._id}>
                <span className="notification-pip" />
                <div><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
