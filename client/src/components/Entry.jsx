const EXAMPLE = 'Example: the assumption “Traffic stays under 50 requests per second” is broken, '
  + 'which puts three decisions at risk.';

/** What the app shows when an assumption breaks, drawn with the same styles as the real page. */
function Example() {
  return (
    <div className="entry-example" role="img" aria-label={EXAMPLE}>
      <div className="broken-card">
        <div className="broken-beam">
          <span>Broken assumption</span>
          <strong>Traffic stays under 50 requests per second</strong>
        </div>
        <div className="broken-load">
          <p>3 decisions at risk</p>
          <ol className="impact">
            <li>
              <b>Run a single API server</b>
              <span className="meta">Rests on it directly</span>
              <ol className="impact">
                <li>
                  <b>Keep sessions in server memory</b>
                  <span className="meta">Through “Run a single API server”</span>
                  <ol className="impact">
                    <li>
                      <b>Store carts in the session</b>
                      <span className="meta">Through “Keep sessions in server memory”</span>
                    </li>
                  </ol>
                </li>
              </ol>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}

/** The log in and sign up pages: a form on one side, what the app does on the other. */
export function Entry({ title, children }) {
  return (
    <div className="entry">
      <div className="entry-form">
        <h1>{title}</h1>
        {children}
      </div>
      <div className="entry-about">
        <p>See which decisions are at risk when an assumption breaks.</p>
        <Example />
      </div>
    </div>
  );
}
