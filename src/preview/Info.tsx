import { Reference } from '../ui/Reference';
import { catalog } from './sample';

export function Info(
  props: Omit<React.ComponentProps<typeof Reference>, 'catalog'> & { layout: number },
) {
  return <Reference {...props} catalog={catalog} />;
}
