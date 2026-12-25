import { Mark } from '../../shared/Logo';

type PictureProps = {
  name: string;
  width: number;
  height: number;
  className?: string;
  eager?: boolean;
  small?: boolean;
};

/** AVIF con respaldo WebP, en dos tamaños y con medidas fijas para no mover la página. */
export const Picture = ({ name, width, height, className, eager, small }: PictureProps) => {
  const file = `/images/${name}${small ? '-small' : ''}`;
  return (
    <picture>
      <source srcSet={`${file}.avif`} type="image/avif" />
      <img
        src={`${file}.webp`}
        alt=""
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={className}
      />
    </picture>
  );
};

/** La bolsa es una foto en blanco; la etiqueta de cada origen se dibuja encima. */
export const Bag = ({
  origin,
  color,
  className = '',
  small = false,
}: {
  origin: string;
  color: string;
  className?: string;
  /** Miniatura: solo el emblema, sin texto. */
  small?: boolean;
}) => (
  <div
    className={`relative aspect-4/5 @container ${small ? 'h-full lg:h-[90%]' : ''} ${className}`}
  >
    <Picture
      name="bag"
      width={240}
      height={300}
      small={small}
      eager
      className="size-full object-contain"
    />
    <div
      className="absolute inset-x-0 top-[38%] flex flex-col items-center gap-[2cqw] leading-none"
      aria-hidden="true"
    >
      <span style={{ color }}>
        <Mark className={small ? 'size-[24cqw]' : 'size-[15cqw]'} />
      </span>
      {!small && (
        <>
          <span className="font-display text-[9cqw]">{origin}</span>
          <span className="text-[5cqw] text-soft">340 g</span>
        </>
      )}
    </div>
  </div>
);
