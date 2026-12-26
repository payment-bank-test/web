import type { Card } from './checkoutSlice';

/* Los SVG traen margen alrededor: se recorta con la proporción de cada marca. */
const LOGOS = {
  VISA: { file: 'visa-logo', name: 'VISA', shape: 'aspect-[12/5]' },
  MASTERCARD: { file: 'mastercard-logo', name: 'Mastercard', shape: 'aspect-[12/7]' },
};

export const BrandLogo = ({
  brand,
  className = 'h-5',
}: {
  brand: Card['brand'];
  className?: string;
}) => {
  const { file, name, shape } = LOGOS[brand];
  return (
    <img src={`/images/${file}.svg`} alt={name} className={`object-cover ${shape} ${className}`} />
  );
};
