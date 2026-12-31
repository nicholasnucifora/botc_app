import { Reference } from '../ui/Reference';
import { catalog } from './sample';

export function Info(props: Omit<React.ComponentProps<typeof Reference>, 'catalog'>) {
  return <Reference {...props} catalog={catalog} />;
}
