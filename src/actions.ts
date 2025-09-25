export const createThreadUseCase = async () => {

    try {
        const resp = await fetch(`${import.meta.env.VITE_ASSISTANT_API}/create-thread`, {
            method: 'POST'
        });
        const {id} = await resp.json() as { id: string };
        return id;
    } catch (error) {
        console.log(error);
        throw new Error('Error creating thread');
    }
}


export const postQuestionUseCase = async (threadId: string | undefined, question: string) => {
    try {
        const resp = await fetch(`${import.meta.env.VITE_ASSISTANT_API}/user-question`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({threadId, question})
        });


        const replies = await resp.json();
        console.log(replies);
        return replies;
    } catch (error) {
        console.log(error);
        throw new Error('Error posting question')
    }


};


