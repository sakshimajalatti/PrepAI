import { useEffect } from 'react';

const APP_NAME = 'ProPrep AI';

/** Sets the browser tab title for a page ("Dashboard · ProPrep AI"). */
const useDocumentTitle = (title) => {
    useEffect(() => {
        document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} · AI interview preparation`;
    }, [title]);
};

export default useDocumentTitle;
