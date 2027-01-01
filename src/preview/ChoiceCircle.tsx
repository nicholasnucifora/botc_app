import { Face } from './People';
import { PopupCircle, type CircleOptions } from '../ui/components/PopupCircle';
export function ChoiceCircle(props: CircleOptions) {
  return <PopupCircle {...props} host="Robin" portrait={(name) => <Face name={name} />} />;
}
