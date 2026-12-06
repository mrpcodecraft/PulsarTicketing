import { useId, useState } from 'react';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { IconButton, InputAdornment, TextField, TextFieldProps } from '@mui/material';

interface PasswordFieldProps extends Omit<TextFieldProps, 'type'> {
  autoCompleteValue: 'current-password' | 'new-password';
}

export function PasswordField({
  autoCompleteValue,
  slotProps,
  id,
  ...rest
}: PasswordFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...rest}
      id={fieldId}
      type={visible ? 'text' : 'password'}
      autoComplete={autoCompleteValue}
      slotProps={{
        ...slotProps,
        htmlInput: {
          ...slotProps?.htmlInput,
          autoCapitalize: 'none',
          spellCheck: false,
        },
        input: {
          ...slotProps?.input,
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                type="button"
                aria-label={visible ? 'Hide password' : 'Show password'}
                aria-pressed={visible}
                onClick={() => setVisible((prev) => !prev)}
                edge="end"
              >
                {visible ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
