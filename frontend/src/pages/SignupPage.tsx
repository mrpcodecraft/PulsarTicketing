import React, { useId, useRef, useState } from 'react';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Link as MuiLink,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { PasswordField } from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import {
  PASSWORD_RULES,
  validateEmail,
  validateFullName,
  validateOrganizationName,
  validatePasswordComplexity,
  validateSlug,
} from '../utils/validation';

type SignupField = 'fullName' | 'email' | 'organizationName' | 'organizationSlug' | 'password';

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const rulesId = useId();

  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const orgNameRef = useRef<HTMLInputElement>(null);
  const orgSlugRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationSlug, setOrganizationSlug] = useState('');
  const [password, setPassword] = useState('');

  const [touched, setTouched] = useState<Partial<Record<SignupField, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<SignupField, string | null>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateField = (field: SignupField, value: string): string | null => {
    switch (field) {
      case 'fullName':
        return validateFullName(value);
      case 'email':
        return validateEmail(value);
      case 'organizationName':
        return validateOrganizationName(value);
      case 'organizationSlug':
        return validateSlug(value, false);
      case 'password':
        return validatePasswordComplexity(value, true);
    }
  };

  const handleBlur = (field: SignupField, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
  };

  const handleChange = (field: SignupField, value: string, setter: (v: string) => void) => {
    setter(value);
    if (touched[field] && errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const nextErrors: Record<SignupField, string | null> = {
      fullName: validateField('fullName', fullName),
      email: validateField('email', email),
      organizationName: validateField('organizationName', organizationName),
      organizationSlug: validateField('organizationSlug', organizationSlug),
      password: validateField('password', password),
    };

    setTouched({
      fullName: true,
      email: true,
      organizationName: true,
      organizationSlug: true,
      password: true,
    });
    setErrors(nextErrors);

    if (nextErrors.fullName) {
      fullNameRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.organizationName) {
      orgNameRef.current?.focus();
      return;
    }
    if (nextErrors.organizationSlug) {
      orgSlugRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await signup({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        organizationName: organizationName.trim(),
        organizationSlug: organizationSlug.trim() || undefined,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(extractApiErrorMessage(err, 'Unable to create your account and organization.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const derivedSlugPreview = organizationName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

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
      <Container maxWidth="sm">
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
                Create your workspace
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Register your account and provision a dedicated tenant organization.
              </Typography>

              {serverError && (
                <Alert severity="error" role="alert" sx={{ mb: 2.5 }}>
                  {serverError}
                </Alert>
              )}

              <Box component="form" noValidate onSubmit={handleSubmit}>
                <Stack spacing={2.25}>
                  <TextField
                    inputRef={fullNameRef}
                    id="signup-full-name"
                    name="fullName"
                    label="Full name"
                    required
                    fullWidth
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => handleChange('fullName', e.target.value, setFullName)}
                    onBlur={() => handleBlur('fullName', fullName)}
                    error={Boolean(touched.fullName && errors.fullName)}
                    helperText={touched.fullName && errors.fullName ? errors.fullName : undefined}
                    slotProps={{ htmlInput: { enterKeyHint: 'next' } }}
                  />

                  <TextField
                    inputRef={emailRef}
                    id="signup-email"
                    name="email"
                    label="Work email"
                    type="email"
                    required
                    fullWidth
                    autoComplete="username"
                    value={email}
                    onChange={(e) => handleChange('email', e.target.value, setEmail)}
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

                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      inputRef={orgNameRef}
                      id="signup-org-name"
                      name="organizationName"
                      label="Organization name"
                      required
                      fullWidth
                      autoComplete="organization"
                      value={organizationName}
                      onChange={(e) => handleChange('organizationName', e.target.value, setOrganizationName)}
                      onBlur={() => handleBlur('organizationName', organizationName)}
                      error={Boolean(touched.organizationName && errors.organizationName)}
                      helperText={
                        touched.organizationName && errors.organizationName
                          ? errors.organizationName
                          : undefined
                      }
                      slotProps={{ htmlInput: { enterKeyHint: 'next' } }}
                    />

                    <TextField
                      inputRef={orgSlugRef}
                      id="signup-org-slug"
                      name="organizationSlug"
                      label="Workspace slug (optional)"
                      fullWidth
                      placeholder={derivedSlugPreview || 'acme-support'}
                      value={organizationSlug}
                      onChange={(e) => handleChange('organizationSlug', e.target.value, setOrganizationSlug)}
                      onBlur={() => handleBlur('organizationSlug', organizationSlug)}
                      error={Boolean(touched.organizationSlug && errors.organizationSlug)}
                      helperText={
                        touched.organizationSlug && errors.organizationSlug
                          ? errors.organizationSlug
                          : 'Auto-generated if left blank'
                      }
                      slotProps={{
                        htmlInput: {
                          spellCheck: false,
                          autoCapitalize: 'none',
                          enterKeyHint: 'next',
                        },
                      }}
                    />
                  </Stack>

                  <Box>
                    <Box
                      id={rulesId}
                      sx={{
                        mb: 1,
                        p: 1.5,
                        borderRadius: 1.5,
                        bgcolor: 'grey.50',
                        border: '1px solid',
                        borderColor: touched.password && errors.password ? 'error.light' : 'divider',
                      }}
                    >
                      <Typography variant="caption" fontWeight={600} color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                        Password requirements
                      </Typography>
                      <Box
                        component="ul"
                        sx={{
                          listStyle: 'none',
                          p: 0,
                          m: 0,
                          display: 'grid',
                          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                          gap: 0.5,
                        }}
                      >
                        {PASSWORD_RULES.map((rule) => {
                          const met = rule.test(password);
                          return (
                            <Box
                              component="li"
                              key={rule.id}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.75,
                                fontSize: '0.75rem',
                                color: met ? 'success.main' : 'text.secondary',
                              }}
                            >
                              {met ? (
                                <CheckCircleOutlineIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                              ) : (
                                <RadioButtonUncheckedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                              )}
                              <span>{rule.label}</span>
                            </Box>
                          );
                        })}
                      </Box>
                    </Box>

                    <PasswordField
                      inputRef={passwordRef}
                      id="signup-password"
                      name="password"
                      label="Password"
                      required
                      fullWidth
                      autoCompleteValue="new-password"
                      value={password}
                      onChange={(e) => handleChange('password', e.target.value, setPassword)}
                      onBlur={() => handleBlur('password', password)}
                      error={Boolean(touched.password && errors.password)}
                      helperText={touched.password && errors.password ? errors.password : undefined}
                      slotProps={{
                        htmlInput: {
                          'aria-describedby': rulesId,
                          enterKeyHint: 'done',
                        },
                      }}
                    />
                  </Box>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Creating account...' : 'Create account'}
                  </Button>
                </Stack>
              </Box>

              <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
                Already have an account?{' '}
                <MuiLink component={RouterLink} to="/login" fontWeight={600}>
                  Sign in
                </MuiLink>
              </Typography>
            </CardContent>
          </Card>
        </Stack>
      </Container>
    </Box>
  );
}
