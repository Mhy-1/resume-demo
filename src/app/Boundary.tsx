import { Component } from 'react';
import type { ReactNode } from 'react';

interface Props {
  /** What is shown inside. A part that failed is tried again when this changes. */
  readonly of: string;
  readonly message: string;
  readonly children: ReactNode;
}

interface State {
  readonly of: string;
  readonly failed: boolean;
}

/** Keeps a failure to the part it happens in, so that what the visitor has typed elsewhere is not lost. */
export class Boundary extends Component<Props, State> {
  state: State = { of: this.props.of, failed: false };

  static getDerivedStateFromProps({ of }: Props, state: State): State | null {
    return of === state.of ? null : { of, failed: false };
  }

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="failed" role="alert">
        {this.props.message}
      </p>
    );
  }
}
