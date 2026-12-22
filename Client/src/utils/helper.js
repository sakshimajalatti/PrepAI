export const validateEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(email).toLowerCase());
}   

export const getInitials = (title) =>{
    if(!title) return "";

    const words = title.split(' ');
    let initials = "";

    for(let i = 0 ; i < Math.min(words.length ,2);i++){
        initials +=words[i][0];
    }

    return initials.toUpperCase();
};

/** "1 year" / "3 years" (the API returns experience as a string or a number). */
export const yearsLabel = (experience) => {
    const n = Number(experience);
    if (experience === '' || experience === null || experience === undefined || Number.isNaN(n)) return 'Experience not set';
    return `${n} ${n === 1 ? 'year' : 'years'}`;
};

/** "05 Dec 2026" */
export const formatDate = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
