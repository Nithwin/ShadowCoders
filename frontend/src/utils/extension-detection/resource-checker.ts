/**
 * Resource Checker
 * Probes for accessible extension resources
 */

/**
 * Probes an extension resource to see whether the extension is installed.
 *
 * @param extensionId - Chrome extension id to probe.
 * @param resourcePath - Resource path within the extension.
 * @returns `true` when the resource loads before the 100 ms timeout.
 */
export function checkExtensionByResource(
  extensionId: string,
  resourcePath = 'icon.png',
): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const timeout = setTimeout(() => {
      img.src = '';
      resolve(false);
    }, 100);

    img.onload = () => {
      clearTimeout(timeout);
      resolve(true);
    };

    img.onerror = () => {
      clearTimeout(timeout);
      resolve(false);
    };

    img.src = `chrome-extension://${extensionId}/${resourcePath}`;
  });
}
