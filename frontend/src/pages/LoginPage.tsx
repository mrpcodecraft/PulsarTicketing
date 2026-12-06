import React, { useRef, useState } from 'react';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Collapse,
  Container,
  Link as MuiLink,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { PasswordField } from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { validateEmail, validateSlug } from '../utils/validation';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from || '/';

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const slugRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationSlug, setOrganizationSlug] = useState('');
  const [showOrgSlug, setShowOrgSlug] = useState(false);

  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean; organizationSlug?: boolean }>({});
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null; organizationSlug?: string | null }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateField = (field: 'email' | 'password' | 'organizationSlug', value: string): string | null => {
    if (field === 'email') return validateEmail(value);
    if (field === 'password') return value ? null : 'Password is required.';
    return validateSlug(value, false);
  };

  const handleBlur = (field: 'email' | 'password' | 'organizationSlug', value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const nextErrors = {
      email: validateField('email', email),
      password: validateField('password', password),
      organizationSlug: showOrgSlug ? validateField('organizationSlug', organizationSlug) : null,
    };

    setTouched({ email: true, password: true, organizationSlug: showOrgSlug });
    setErrors(nextErrors);

    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }
    if (nextErrors.organizationSlug) {
      slugRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await login({
        email: email.trim(),
        password,
        organizationSlug: showOrgSlug && organizationSlug.trim() ? organizationSlug.trim() : undefined,
      });
      navigate(fromPath, { replace: true });
    } catch (err) {
      setServerError(extractApiErrorMessage(err, 'Unable to sign in with those credentials.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        py: 4,
        background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
      }}
    >
      <Container maxWidth="xs">
        <Stack spacing={3} alignItems="center">
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ConfirmationNumberOutlinedIcon />
            </Box>
            <Typography variant="h5" component="span" fontWeight={700}>
              DeskPulse
            </Typography>
          </Stack>

          <Card elevation={2} sx={{ width: '100%', border: '1px solid', borderColor: 'divider' }}>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Typography variant="h4" component="h1" fontSize="1.5rem" gutterBottom>
                Sign in to your workspace
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Access your organization&apos;s multi-tenant ticketing portal.
              </Typography>

              {serverError && (
                <Alert severity="error" role="alert" sx={{ mb: 2.5 }}>
                  {serverError}
                </Alert>
              )}

              <Box component="form" noValidate onSubmit={handleSubmit}>
                <Stack spacing={2.25}>
                  <TextField
                    inputRef={emailRef}
                    id="login-email"
                    name="email"
                    label="Work email"
                    type="email"
                    required
                    fullWidth
                    autoComplete="username"
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEmail(val);
                      if (touched.email && errors.email) {
                        setErrors((prev) => ({ ...prev, email: validateField('email', val) }));
                      }
                    }}
                    onBlur={() => handleBlur('email', email)}
                    error={Boolean(touched.email && errors.email)}
                    helperText={touched.email && errors.email ? errors.email : undefined}
                    slotProps={{
                      htmlInput: {
                        spellCheck: false,
                        autoCapitalize: 'none',
                        enterKeyHint: 'next',
                      },
                    }}
                  />

                  <PasswordField
                    inputRef={passwordRef}
                    id="login-password"
                    name="password"
                    label="Password"
                    required
                    fullWidth
                    autoCompleteValue="current-password"
                    value={password}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPassword(val);
                      if (touched.password && errors.password) {
                        setErrors((prev) => ({ ...prev, password: validateField('password', val) }));
                      }
                    }}
                    onBlur={() => handleBlur('password', password)}
                    error={Boolean(touched.password && errors.password)}
                    helperText={touched.password && errors.password ? errors.password : undefined}
                    slotProps={{
                      htmlInput: {
                        enterKeyHint: showOrgSlug ? 'next' : 'done',
                      },
                    }}
                  />

                  <Box>
                    <Button
                      type="button"
                      size="small"
                      variant="text"
                      onClick={() => setShowOrgSlug((prev) => !prev)}
                      sx={{ px: 0.5, minHeight: 32 }}
                    >
                      {showOrgSlug ? 'Hide organization slug' : 'Sign in to a specific organization slug?'}
                    </Button>
                    <Collapse in={showOrgSlug}>
                      <TextField
                        inputRef={slugRef}
                        id="login-org-slug"
                        name="organizationSlug"
                        label="Organization slug (optional)"
                        fullWidth
                        sx={{ mt: 1.25 }}
                        placeholder="acme-support"
                        value={organizationSlug}
                        onChange={(e) => {
                          const val = e.target.value;
                          setOrganizationSlug(val);
                          if (touched.organizationSlug && errors.organizationSlug) {
                            setErrors((prev) => ({
                              ...prev,
                              organizationSlug: validateField('organizationSlug', val),
                            }));
                          }
                        }}
                        onBlur={() => handleBlur('organizationSlug', organizationSlug)}
                        error={Boolean(touched.organizationSlug && errors.organizationSlug)}
                        helperText={
                          touched.organizationSlug && errors.organizationSlug
                            ? errors.organizationSlug
                            : 'Leave blank to sign in to your default organization.'
                        }
                        slotProps={{
                          htmlInput: {
                            spellCheck: false,
                            autoCapitalize: 'none',
                            enterKeyHint: 'done',
                          },
                        }}
                      />
                    </Collapse>
                  </Box>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Signing in...' : 'Sign in'}
                  </Button>
                </Stack>
              </Box>

              <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
                New to DeskPulse?{' '}
                <MuiLink component={RouterLink} to="/signup" fontWeight={600}>
                  Create an organization &amp; account
                </MuiLink>
              </Typography>
            </CardContent>
          </Card>
        </Stack>
      </Container>
    </Box>
  );
}
