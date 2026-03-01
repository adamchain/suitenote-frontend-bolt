import '../../styles/form/input.css';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

/**
 * Input — same look as login page. Use in every module form.
 */
export default function Input(props: InputProps) {
  return <input className="sn-input" {...props} />;
}
