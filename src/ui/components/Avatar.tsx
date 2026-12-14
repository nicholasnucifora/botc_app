/** A person: their photo if they have one, else their initial in a circle. */
export function Avatar({
  name,
  photo,
  size = 40,
}: {
  name: string;
  photo?: string;
  size?: number;
}) {
  return photo ? (
    <img className="avatar" src={photo} alt="" width={size} height={size} draggable={false} />
  ) : (
    <span
      className="avatar avatar-initial"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
