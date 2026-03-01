import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';
import { CheckCircle, CircleNotch, WarningCircle } from '@phosphor-icons/react';

interface InvitationDetails {
  email: string;
  organizationName: string;
  roleName: string;
  teamName?: string;
  inviterName?: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
}

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [invitation, setInvitation] = useState<InvitationDetails | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswordFields, setShowPasswordFields] = useState(false);

  useEffect(() => {
    const fetchInvitation = async () => {
      if (!token) {
        setError('Invalid invitation link');
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(`/invitations/token/${token}`);
        if (response.data.success) {
          const inv = response.data.data;
          setInvitation({
            email: inv.email,
            organizationName: inv.organizationName || 'Organization',
            roleName: inv.roleName || 'Team Member',
            teamName: inv.teamName,
            inviterName: inv.invitedByName,
            expiresAt: inv.expiresAt,
            status: inv.status,
          });
        } else {
          setError(response.data.error?.message || 'Failed to load invitation');
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Invalid or expired invitation';
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    fetchInvitation();
  }, [token]);

  // Format phone number for display
  const formatPhoneDisplay = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
    setPhone(digits);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!firstName.trim() || !lastName.trim()) {
      setError('Please enter your full name');
      return;
    }

    if (phone.length < 10) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }

    // Only validate password if user chose to set one
    if (showPasswordFields) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters');
        return;
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match');
        return;
      }
    }

    setSubmitting(true);

    try {
      const response = await api.post(`/invitations/token/${token}/accept`, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone, // Just 10 digits, no +1 prefix - auth service expects this format
        ...(showPasswordFields && password ? { password } : {}),
      });

      if (response.data.success) {
        const { user, organization, tokens, capabilities } = response.data.data;
        // Auto-login the user and redirect to dashboard
        setAuth(user, organization, tokens, capabilities);
        toast.success('Welcome! Your account has been created.');
        navigate('/');
      } else {
        setError(response.data.error?.message || 'Failed to accept invitation');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to accept invitation';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="auth-page relative">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/20 blur-3xl pointer-events-none" aria-hidden />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <CircleNotch className="h-10 w-10 animate-spin text-white mx-auto" />
            <p className="mt-4 text-gray-400">Loading invitation...</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state (no invitation found)
  if (error && !invitation) {
    return (
      <div className="auth-page relative">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/20 blur-3xl pointer-events-none" aria-hidden />
        <header className="relative z-10 px-6 py-4">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-10 w-auto max-w-[200px] object-contain brightness-0 invert" />
          </Link>
        </header>
        <div className="flex-1 flex items-center justify-center px-6 relative z-10">
          <div className="w-full max-w-md text-center">
            <div className="mx-auto w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mb-6">
              <WarningCircle className="h-8 w-8 text-red-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">Invalid Invitation</h2>
            <p className="text-gray-400 mb-8">{error}</p>
            <Link
              to="/login"
              className="inline-flex h-12 px-8 bg-white text-black text-sm font-semibold rounded-xl hover:bg-gray-200 transition-colors items-center justify-center"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Already accepted
  if (invitation?.status === 'accepted') {
    return (
      <div className="auth-page relative">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/20 blur-3xl pointer-events-none" aria-hidden />
        <header className="relative z-10 px-6 py-4">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-10 w-auto max-w-[200px] object-contain brightness-0 invert" />
          </Link>
        </header>
        <div className="flex-1 flex items-center justify-center px-6 relative z-10">
          <div className="w-full max-w-md text-center">
            <div className="mx-auto w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mb-6">
              <CheckCircle className="h-8 w-8 text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">Invitation Already Accepted</h2>
            <p className="text-gray-400 mb-8">This invitation has already been used. Please log in with your account.</p>
            <Link
              to="/login"
              className="inline-flex h-12 px-8 bg-white text-black text-sm font-semibold rounded-xl hover:bg-gray-200 transition-colors items-center justify-center"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Expired
  if (invitation?.status === 'expired' || (invitation && new Date(invitation.expiresAt) < new Date())) {
    return (
      <div className="auth-page relative">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/20 blur-3xl pointer-events-none" aria-hidden />
        <header className="relative z-10 px-6 py-4">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-10 w-auto max-w-[200px] object-contain brightness-0 invert" />
          </Link>
        </header>
        <div className="flex-1 flex items-center justify-center px-6 relative z-10">
          <div className="w-full max-w-md text-center">
            <div className="mx-auto w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mb-6">
              <WarningCircle className="h-8 w-8 text-yellow-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">Invitation Expired</h2>
            <p className="text-gray-400 mb-8">This invitation has expired. Please contact the person who invited you to send a new invitation.</p>
            <Link
              to="/login"
              className="inline-flex h-12 px-8 bg-white text-black text-sm font-semibold rounded-xl hover:bg-gray-200 transition-colors items-center justify-center"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Revoked
  if (invitation?.status === 'revoked') {
    return (
      <div className="auth-page relative">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/20 blur-3xl pointer-events-none" aria-hidden />
        <header className="relative z-10 px-6 py-4">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-10 w-auto max-w-[200px] object-contain brightness-0 invert" />
          </Link>
        </header>
        <div className="flex-1 flex items-center justify-center px-6 relative z-10">
          <div className="w-full max-w-md text-center">
            <div className="mx-auto w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mb-6">
              <WarningCircle className="h-8 w-8 text-red-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">Invitation Revoked</h2>
            <p className="text-gray-400 mb-8">This invitation has been revoked. Please contact the person who invited you if you believe this is an error.</p>
            <Link
              to="/login"
              className="inline-flex h-12 px-8 bg-white text-black text-sm font-semibold rounded-xl hover:bg-gray-200 transition-colors items-center justify-center"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Main form
  return (
    <div className="auth-page relative">
      {/* Gradient background */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/20 blur-3xl pointer-events-none"
        aria-hidden
      />

      {/* Header */}
      <header className="relative z-10 px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center">
          <img src="/logo.png" alt="Suitenote" className="h-10 w-auto max-w-[200px] object-contain brightness-0 invert" />
        </Link>
        <Link
          to="/login"
          className="text-[10px] font-bold tracking-widest text-gray-400 hover:text-white transition-colors"
        >
          SIGN IN
        </Link>
      </header>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-lg">
          {/* Title */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">Join {invitation?.organizationName}</h1>
            <p className="text-gray-500">
              {invitation?.inviterName ? `${invitation.inviterName} invited you` : "You've been invited"} to join as a <span className="text-gray-400">{invitation?.roleName}</span>
              {invitation?.teamName && <> on the <span className="text-gray-400">{invitation.teamName}</span> team</>}
            </p>
          </div>

          {/* Form */}
          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Email (read-only) */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                Email
              </label>
              <input
                type="email"
                value={invitation?.email || ''}
                disabled
                className="w-full h-12 px-4 rounded-xl border border-white/10 bg-white/5 text-gray-400 cursor-not-allowed"
              />
            </div>

            {/* Name fields */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-gray-400 mb-2">
                  First name
                </label>
                <input
                  id="firstName"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="John"
                  className="w-full h-12 px-4 rounded-xl border border-white/20 bg-transparent text-white placeholder:text-gray-600 focus:outline-none focus:border-white/50 transition-all"
                />
              </div>
              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-gray-400 mb-2">
                  Last name
                </label>
                <input
                  id="lastName"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Doe"
                  className="w-full h-12 px-4 rounded-xl border border-white/20 bg-transparent text-white placeholder:text-gray-600 focus:outline-none focus:border-white/50 transition-all"
                />
              </div>
            </div>

            {/* Phone Number */}
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-400 mb-2">
                Phone number
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">+1</span>
                <input
                  id="phone"
                  type="tel"
                  required
                  value={formatPhoneDisplay(phone)}
                  onChange={handlePhoneChange}
                  placeholder="(555) 123-4567"
                  className="w-full h-12 pl-12 pr-4 rounded-xl border border-white/20 bg-transparent text-white placeholder:text-gray-600 focus:outline-none focus:border-white/50 transition-all"
                />
              </div>
              <p className="text-xs text-gray-600 mt-1.5">
                You'll use this to sign in with a verification code
              </p>
            </div>

            {/* Optional Password Section */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowPasswordFields(!showPasswordFields)}
                className="text-sm text-gray-500 hover:text-white transition-colors flex items-center gap-2"
              >
                <span className={`inline-block w-4 h-4 rounded border transition-colors ${showPasswordFields ? 'bg-white border-white' : 'border-gray-600'}`}>
                  {showPasswordFields && (
                    <svg className="w-4 h-4 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </span>
                Also set a password (optional)
              </button>
            </div>

            {showPasswordFields && (
              <>
                {/* Password */}
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-gray-400 mb-2">
                    Create password
                  </label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                    className="w-full h-12 px-4 rounded-xl border border-white/20 bg-transparent text-white placeholder:text-gray-600 focus:outline-none focus:border-white/50 transition-all"
                  />
                </div>

                {/* Confirm Password */}
                <div>
                  <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-400 mb-2">
                    Confirm password
                  </label>
                  <input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    className="w-full h-12 px-4 rounded-xl border border-white/20 bg-transparent text-white placeholder:text-gray-600 focus:outline-none focus:border-white/50 transition-all"
                  />
                </div>
              </>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 bg-white text-black text-sm font-semibold rounded-xl hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center mt-6"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin mr-2" />
                  Creating account...
                </>
              ) : (
                'Create Account & Join'
              )}
            </button>
          </form>

          <p className="text-sm text-gray-600 text-center mt-8">
            Already have an account?{' '}
            <Link to="/login" className="text-white hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-4 text-center">
        <p className="text-xs text-gray-600">
          By continuing, you agree to our{' '}
          <a href="#" className="text-gray-500 hover:text-white transition-colors">Terms</a>
          {' '}and{' '}
          <a href="#" className="text-gray-500 hover:text-white transition-colors">Privacy Policy</a>.
        </p>
      </footer>
    </div>
  );
}
