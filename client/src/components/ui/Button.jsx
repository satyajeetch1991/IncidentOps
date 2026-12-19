import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
const variants = cva("btn", {
  variants: {
    variant: {
      primary: "btn-primary",
      outline: "btn-outline",
      quiet: "btn-quiet",
    },
  },
  defaultVariants: { variant: "primary" },
});
export function Button({ asChild = false, variant, className = "", ...props }) {
  const Component = asChild ? Slot : "button";
  return <Component className={variants({ variant, className })} {...props} />;
}
