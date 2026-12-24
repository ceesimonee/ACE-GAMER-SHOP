export default function Field({ name, label, type = 'text', ...props }) {
  return <label className="field">{label}<input name={name} type={type} {...props}/></label>;
}
