import { Field, type FieldProps } from '@fluentui/react-components';

type FormFieldProps = Omit<FieldProps, 'validationMessage' | 'validationState'> & {
  error?: string;
};

export default function FormField({ error, ...props }: FormFieldProps) {
  return <Field {...props} validationMessage={error} validationState={error ? 'error' : 'none'} />;
}
