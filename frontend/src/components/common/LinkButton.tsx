import type { MouseEventHandler } from 'react';
import { Button, type ButtonProps } from '@fluentui/react-components';
import { useHref, useLinkClickHandler } from 'react-router-dom';

type LinkButtonProps = Omit<Extract<ButtonProps, { as: 'a' }>, 'as' | 'href' | 'onClick'> & {
  to: string;
  state?: unknown;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

export default function LinkButton({ to, state, onClick, ...props }: LinkButtonProps) {
  const href = useHref(to);
  const follow = useLinkClickHandler<HTMLAnchorElement>(to, { state });

  return (
    <Button
      {...props}
      as="a"
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) follow(event);
      }}
    />
  );
}
